
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_, and_
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel, Field, ConfigDict

from .database import get_db
from .security import get_current_user
from .models import User, Listing, Connection, UserBlock, CommunityReport

router = APIRouter(prefix="/safety", tags=["Community Care"])


def blocked_between(db, first, second):
    return db.query(UserBlock).filter(
        or_(
            and_(
                UserBlock.blocker_id == first,
                UserBlock.blocked_id == second
            ),
            and_(
                UserBlock.blocker_id == second,
                UserBlock.blocked_id == first
            )
        )
    ).first() is not None


def ensure_connection_allowed(db, first, second):
    if blocked_between(db, first, second):
        raise HTTPException(
            403,
            "This community connection is unavailable."
        )


class ReportInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    target_type: Literal["listing", "user"]
    target_id: int

    reason: Literal[
        "Misleading listing",
        "Suspicious activity",
        "Prohibited item",
        "Harassment",
        "Spam",
        "Other"
    ]

    details: str = Field(default="", max_length=1000)


@router.post("/reports", status_code=201)
def report(
    data: ReportInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if data.target_type == "listing":
        target = db.get(Listing, data.target_id)

        if not target:
            raise HTTPException(404, "Listing not found.")

        owner_id = target.owner_id

    else:
        target = db.get(User, data.target_id)

        if not target:
            raise HTTPException(404, "User not found.")

        owner_id = target.id

    if owner_id == user.id:
        raise HTTPException(400, "You cannot report yourself.")

    record = CommunityReport(
        reporter_id=user.id,
        target_type=data.target_type,
        target_id=data.target_id,
        reason=data.reason,
        details=data.details
    )

    db.add(record)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "You already reported this.")

    return {"success": True}


@router.get("/blocks")
def blocks(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    records = db.query(UserBlock, User).join(
        User,
        User.id == UserBlock.blocked_id
    ).filter(
        UserBlock.blocker_id == user.id
    ).all()

    return [
        {"id": target.id, "name": target.full_name}
        for block, target in records
    ]


@router.post("/blocks/{target_id}")
def block_user(
    target_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if target_id == user.id:
        raise HTTPException(400, "You cannot block yourself.")

    if not db.get(User, target_id):
        raise HTTPException(404, "User not found.")

    if not db.get(UserBlock, (user.id, target_id)):
        db.add(UserBlock(
            blocker_id=user.id,
            blocked_id=target_id
        ))

        try:
            db.flush()
        except IntegrityError:
            db.rollback()

    db.query(Connection).filter(
        or_(
            and_(
                Connection.sender_id == user.id,
                Connection.receiver_id == target_id
            ),
            and_(
                Connection.sender_id == target_id,
                Connection.receiver_id == user.id
            )
        ),
        Connection.status.in_(["pending", "accepted"])
    ).update(
        {Connection.status: "cancelled"},
        synchronize_session=False
    )

    db.commit()

    return {"success": True}


@router.delete("/blocks/{target_id}")
def unblock_user(
    target_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    record = db.get(UserBlock, (user.id, target_id))

    if record:
        db.delete(record)
        db.commit()

    return {"success": True}
