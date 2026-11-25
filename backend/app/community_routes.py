
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ConfigDict
from sqlalchemy import or_
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from .database import get_db
from .models import User, Listing, Connection, CommunityMessage
from .security import get_current_user

from .safety_routes import ensure_connection_allowed

router = APIRouter(
    prefix="/community",
    tags=["Community"]
)


class ConnectInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    listing_id: int
    note: str = Field(min_length=5, max_length=500)


class ActionInput(BaseModel):
    action: Literal["accept", "decline", "cancel"]


class MessageInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    content: str = Field(min_length=1, max_length=1000)


def serialize(c, user):
    return {
        "id": c.id,
        "listing_id": c.listing_id,
        "listing_title": c.listing.title,
        "listing_kind": c.listing.kind,
        "sender_id": c.sender_id,
        "receiver_id": c.receiver_id,
        "sender_name": c.sender.full_name,
        "receiver_name": c.receiver.full_name,
        "direction": (
            "outgoing" if c.sender_id == user.id
            else "incoming"
        ),
        "note": c.note,
        "status": c.status,
        "created_at": c.created_at
    }


def authorized(cid, user, db):
    c = db.get(Connection, cid)

    if not c or user.id not in (c.sender_id, c.receiver_id):
        raise HTTPException(404, "Connection not found.")

    return c


def message_data(m):
    return {
        "id": m.id,
        "sender_id": m.sender_id,
        "sender_name": m.sender.full_name,
        "content": m.content,
        "created_at": m.created_at
    }


@router.post("/connections", status_code=201)
def connect(
    data: ConnectInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    listing = db.get(Listing, data.listing_id)

    if not listing or not listing.available:
        raise HTTPException(404, "This item is unavailable.")

    if listing.owner_id == user.id:
        raise HTTPException(400, "This is your own listing.")

    ensure_connection_allowed(db, user.id, listing.owner_id)

    existing = db.query(Connection).filter(
        Connection.listing_id == listing.id,
        Connection.sender_id == user.id
    ).first()

    if existing:
        raise HTTPException(
            409,
            "You have already contacted this listing. Check your inbox."
        )

    accepted = db.query(Connection).filter(
        Connection.listing_id == listing.id,
        Connection.status.in_(["accepted", "completed"])
    ).first()

    if accepted:
        raise HTTPException(
            409,
            "An exchange is already being arranged."
        )

    c = Connection(
        listing_id=listing.id,
        sender_id=user.id,
        receiver_id=listing.owner_id,
        note=data.note,
        status="pending"
    )

    db.add(c)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Connection already exists.")

    db.refresh(c)
    return serialize(c, user)


@router.get("/connections")
def inbox(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    records = db.query(Connection).filter(
        or_(
            Connection.sender_id == user.id,
            Connection.receiver_id == user.id
        )
    ).order_by(Connection.id.desc()).all()

    return [serialize(c, user) for c in records]


@router.patch("/connections/{cid}")
def update_connection(
    cid: int,
    data: ActionInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    c = authorized(cid, user, db)
    if data.action == "accept":
        ensure_connection_allowed(db, c.sender_id, c.receiver_id)

    old_status = c.status

    if data.action in ("accept", "decline"):

        if c.receiver_id != user.id:
            raise HTTPException(403, "Only the listing owner can do this.")

        if old_status != "pending":
            raise HTTPException(409, "This request has already been handled.")

        if data.action == "accept" and db.query(Connection).filter(
            Connection.listing_id == c.listing_id,
            Connection.status == "completed"
        ).first():
            raise HTTPException(409, "This exchange is already completed.")

        if data.action == "accept" and not c.listing.available:
            raise HTTPException(409, "This listing is closed.")

        new_status = (
            "accepted" if data.action == "accept"
            else "declined"
        )

    else:

        if old_status == "pending" and c.sender_id != user.id:
            raise HTTPException(403, "Only the sender can cancel this request.")

        if old_status not in ("pending", "accepted"):
            raise HTTPException(409, "This connection is already closed.")

        new_status = "cancelled"

    try:
        count = db.query(Connection).filter(
            Connection.id == cid,
            Connection.status == old_status
        ).update(
            {Connection.status: new_status},
            synchronize_session=False
        )

        if count != 1:
            db.rollback()
            raise HTTPException(409, "This connection has changed. Refresh your inbox.")

        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            409,
            "Another connection has already been accepted for this item."
        )

    db.refresh(c)
    return serialize(c, user)


@router.get("/connections/{cid}/messages")
def messages(
    cid: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    c = authorized(cid, user, db)

    return [message_data(m) for m in c.messages]


@router.post("/connections/{cid}/messages", status_code=201)
def send(
    cid: int,
    data: MessageInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    c = authorized(cid, user, db)

    ensure_connection_allowed(db, c.sender_id, c.receiver_id)

    if c.status != "accepted":
        raise HTTPException(
            403,
            "Messaging requires an accepted connection."
        )

    m = CommunityMessage(
        connection_id=cid,
        sender_id=user.id,
        content=data.content
    )

    db.add(m)
    db.commit()
    db.refresh(m)

    return message_data(m)
