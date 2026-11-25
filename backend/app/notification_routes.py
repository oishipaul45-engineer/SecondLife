
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel

from .database import get_db
from .security import get_current_user
from .models import (
    User, Connection, CommunityMessage, NotificationRead
)

router = APIRouter(
    prefix="/notifications",
    tags=["Notifications"]
)


class ReadInput(BaseModel):
    event_key: str


def collect_notifications(user, db):
    records = db.query(Connection).filter(
        or_(
            Connection.sender_id == user.id,
            Connection.receiver_id == user.id
        )
    ).all()

    read_keys = {
        row.event_key
        for row in db.query(NotificationRead).filter(
            NotificationRead.user_id == user.id
        ).all()
    }

    events = []

    def add(key, title, description, kind, connection_id):
        events.append({
            "id": key,
            "title": title,
            "description": description,
            "kind": kind,
            "connection_id": connection_id,
            "read": key in read_keys
        })

    for c in records:
        title = c.listing.title
        incoming = c.receiver_id == user.id

        if incoming:
            add(
                f"connection:{c.id}:incoming",
                "Someone wants to connect.",
                f"{c.sender.full_name} contacted you about {title}.",
                "request",
                c.id
            )

        if not incoming and c.status == "accepted":
            add(
                f"connection:{c.id}:accepted",
                "Your connection was accepted!",
                f"You can now discuss {title} privately.",
                "accepted",
                c.id
            )

        if not incoming and c.status == "declined":
            add(
                f"connection:{c.id}:declined",
                "A connection update.",
                f"Your request concerning {title} was declined.",
                "update",
                c.id
            )

        if c.status == "cancelled":
            add(
                f"connection:{c.id}:cancelled",
                "A connection has ended.",
                f"The connection concerning {title} was cancelled.",
                "update",
                c.id
            )

        if c.status == "completed":
            add(
                f"connection:{c.id}:completed",
                "Another life begins!",
                f"The exchange of {title} has been completed.",
                "completed",
                c.id
            )

    messages = db.query(CommunityMessage).join(
        Connection,
        CommunityMessage.connection_id == Connection.id
    ).filter(
        CommunityMessage.sender_id != user.id,
        or_(
            Connection.sender_id == user.id,
            Connection.receiver_id == user.id
        )
    ).order_by(CommunityMessage.id.desc()).limit(500).all()

    for message in messages:
        add(
            f"message:{message.id}",
            "A little hello.",
            f"{message.sender.full_name} sent you a message.",
            "message",
            message.connection_id
        )

    # Unread notifications are displayed first.
    events.sort(key=lambda event: event["read"])

    return events


@router.get("/")
def notifications(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    events = collect_notifications(user, db)

    return {
        "unread": sum(not event["read"] for event in events),
        "items": events
    }


def save_read(user, key, db):
    existing = db.query(NotificationRead).filter(
        NotificationRead.user_id == user.id,
        NotificationRead.event_key == key
    ).first()

    if not existing:
        try:
            with db.begin_nested():
                db.add(NotificationRead(
                    user_id=user.id,
                    event_key=key
                ))
                db.flush()
        except IntegrityError:
            pass


@router.post("/read")
def mark_read(
    data: ReadInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    events = collect_notifications(user, db)

    if not any(event["id"] == data.event_key for event in events):
        raise HTTPException(404, "Notification not found.")

    save_read(user, data.event_key, db)
    db.commit()

    return {"success": True}


@router.post("/read-all")
def mark_all_read(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    for event in collect_notifications(user, db):
        if not event["read"]:
            save_read(user, event["id"], db)

    db.commit()

    return {"success": True}
