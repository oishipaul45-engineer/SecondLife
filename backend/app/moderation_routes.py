
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field, ConfigDict

from .database import get_db
from .admin_routes import require_admin

from .models import (
    User,
    Listing,
    AdminMembership,
    AccountSuspension,
    ListingRestriction,
    EnforcementAudit
)


def moderation_db():
    yield from _moderation_session()


def _moderation_session():
    dependency = get_db()
    db = next(dependency)

    try:
        db.info["moderation_access"] = True
        yield db
    finally:
        db.info.pop("moderation_access", None)
        dependency.close()


router = APIRouter(
    prefix="/moderation",
    tags=["Moderation"]
)


class ModerationInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    action: Literal["restrict", "restore"]
    reason: str = Field(min_length=5, max_length=1000)


@router.get("/members")
def members(
    admin: User = Depends(require_admin),
    db: Session = Depends(moderation_db)
):
    suspended = {
        item.user_id
        for item in db.query(AccountSuspension).all()
    }

    administrators = {
        item.user_id
        for item in db.query(AdminMembership).all()
    }

    return [
        {
            "id": user.id,
            "name": user.full_name,
            "email": user.email,
            "suspended": user.id in suspended,
            "administrator": user.id in administrators
        }
        for user in db.query(User).order_by(
            User.id.desc()
        ).limit(200).all()
    ]


@router.get("/listings")
def listings(
    admin: User = Depends(require_admin),
    db: Session = Depends(moderation_db)
):
    restricted = {
        item.listing_id
        for item in db.query(ListingRestriction).all()
    }

    return [
        {
            "id": item.id,
            "owner_id": item.owner_id,
            "title": item.title,
            "category": item.category,
            "kind": item.kind,
            "available": item.available,
            "restricted": item.id in restricted
        }
        for item in db.query(Listing).order_by(
            Listing.id.desc()
        ).limit(200).all()
    ]


@router.patch("/members/{user_id}")
def moderate_member(
    user_id: int,
    data: ModerationInput,
    admin: User = Depends(require_admin),
    db: Session = Depends(moderation_db)
):
    if not db.get(User, user_id):
        raise HTTPException(404, "Member not found.")

    if (
        user_id == admin.id
        or db.get(AdminMembership, user_id)
    ):
        raise HTTPException(
            403,
            "Administrator accounts cannot be moderated here."
        )

    record = db.get(AccountSuspension, user_id)

    if data.action == "restrict":
        if record:
            raise HTTPException(409, "Member already suspended.")

        db.add(AccountSuspension(
            user_id=user_id,
            admin_id=admin.id,
            reason=data.reason
        ))

        action = "suspend"

    else:
        if not record:
            raise HTTPException(409, "Member is not suspended.")

        db.delete(record)
        action = "restore"

    db.add(EnforcementAudit(
        admin_id=admin.id,
        target_type="user",
        target_id=user_id,
        action=action,
        reason=data.reason
    ))

    db.commit()

    return {"success": True}


@router.patch("/listings/{listing_id}")
def moderate_listing(
    listing_id: int,
    data: ModerationInput,
    admin: User = Depends(require_admin),
    db: Session = Depends(moderation_db)
):
    listing = db.get(Listing, listing_id)

    if not listing:
        raise HTTPException(404, "Listing not found.")

    record = db.get(ListingRestriction, listing_id)

    if data.action == "restrict":
        if record:
            raise HTTPException(409, "Listing already restricted.")

        db.add(ListingRestriction(
            listing_id=listing_id,
            admin_id=admin.id,
            reason=data.reason
        ))

        action = "hide"

    else:
        if not record:
            raise HTTPException(409, "Listing is not restricted.")

        db.delete(record)
        action = "restore"

    db.add(EnforcementAudit(
        admin_id=admin.id,
        target_type="listing",
        target_id=listing_id,
        action=action,
        reason=data.reason
    ))

    db.commit()

    return {"success": True}


@router.get("/audit")
def enforcement_history(
    admin: User = Depends(require_admin),
    db: Session = Depends(moderation_db)
):
    return [
        {
            "id": item.id,
            "admin_id": item.admin_id,
            "target_type": item.target_type,
            "target_id": item.target_id,
            "action": item.action,
            "reason": item.reason,
            "created_at": item.created_at
        }
        for item in db.query(EnforcementAudit).order_by(
            EnforcementAudit.id.desc()
        ).limit(200).all()
    ]

