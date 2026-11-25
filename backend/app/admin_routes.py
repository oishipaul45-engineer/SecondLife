
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field

from .database import get_db
from .security import get_current_user

from .models import (
    User,
    Listing,
    Connection,
    CommunityReport,
    AdminMembership,
    ModerationAudit
)

router = APIRouter(
    prefix="/admin",
    tags=["Administration"]
)


def require_admin(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not db.get(AdminMembership, user.id):
        raise HTTPException(
            status_code=403,
            detail="Administrator access required."
        )

    return user


@router.get("/access")
def admin_access(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return {
        "allowed": db.get(
            AdminMembership,
            user.id
        ) is not None
    }


@router.get("/overview")
def overview(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    return {
        "members": db.query(User).count(),

        "active_listings": db.query(Listing).filter(
            Listing.available.is_(True)
        ).count(),

        "donations": db.query(Listing).filter(
            Listing.kind == "donation",
            Listing.available.is_(True)
        ).count(),

        "requests": db.query(Listing).filter(
            Listing.kind == "request",
            Listing.available.is_(True)
        ).count(),

        "completed": db.query(Connection).filter(
            Connection.status == "completed"
        ).count(),

        "pending_reports": db.query(CommunityReport).filter(
            CommunityReport.status == "pending"
        ).count()
    }


@router.get("/reports")
def reports(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    records = db.query(CommunityReport).order_by(
        CommunityReport.id.desc()
    ).limit(200).all()

    result = []

    for report in records:
        target_name = "Unavailable target"

        if report.target_type == "listing":
            listing = db.get(Listing, report.target_id)

            if listing:
                target_name = listing.title

        elif report.target_type == "user":
            target = db.get(User, report.target_id)

            if target:
                target_name = target.full_name

        result.append({
            "id": report.id,
            "target_id": report.target_id,
            "target_type": report.target_type,
            "target_name": target_name,
            "reason": report.reason,
            "details": report.details,
            "status": report.status,
            "created_at": report.created_at
        })

    return result


class ReportDecision(BaseModel):
    status: Literal["resolved", "dismissed"]
    note: str = Field(min_length=1, max_length=1000)


@router.patch("/reports/{report_id}")
def review_report(
    report_id: int,
    data: ReportDecision,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    report = db.get(CommunityReport, report_id)

    if not report:
        raise HTTPException(404, "Report not found.")

    if not data.note.strip():
        raise HTTPException(400, "A review note is required.")

    previous = report.status

    if previous != "pending":
        raise HTTPException(
            409,
            "This report has already been reviewed."
        )

    changed = db.query(CommunityReport).filter(
        CommunityReport.id == report_id,
        CommunityReport.status == "pending"
    ).update(
        {CommunityReport.status: data.status},
        synchronize_session=False
    )

    if changed != 1:
        db.rollback()
        raise HTTPException(409, "Report already reviewed.")

    db.add(ModerationAudit(
        admin_id=admin.id,
        report_id=report.id,
        previous_status=previous,
        new_status=data.status,
        note=data.note.strip()
    ))

    db.commit()

    return {"success": True}


@router.get("/audit")
def audit(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    records = db.query(ModerationAudit).order_by(
        ModerationAudit.id.desc()
    ).limit(200).all()

    return [
        {
            "id": record.id,
            "admin_id": record.admin_id,
            "report_id": record.report_id,
            "previous_status": record.previous_status,
            "new_status": record.new_status,
            "note": record.note,
            "created_at": record.created_at
        }
        for record in records
    ]
