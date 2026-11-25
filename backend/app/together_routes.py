
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel, Field, ConfigDict

from .database import get_db
from .security import get_current_user
from .admin_routes import require_admin

from .models import (
    User,
    Organisation,
    DonationCampaign,
    CampaignContribution
)

router = APIRouter(
    prefix="/together",
    tags=["Together"]
)


class OrganisationInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=3, max_length=150)

    organisation_type: Literal[
        "NGO",
        "Charity",
        "Student organisation",
        "Community group"
    ]

    description: str = Field(min_length=20, max_length=2000)
    location: str = Field(min_length=2, max_length=150)
    website: str = Field(default="", max_length=250)
    registration_number: str = Field(default="", max_length=100)


class OrganisationDecision(BaseModel):
    status: Literal["approved", "rejected"]
    note: str = Field(min_length=1, max_length=1000)


class CampaignInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(min_length=3, max_length=150)
    description: str = Field(min_length=20, max_length=2000)

    category: Literal[
        "Books",
        "Clothing",
        "Furniture",
        "Electronics",
        "Transport",
        "Other"
    ]

    location: str = Field(min_length=2, max_length=150)
    target_quantity: int = Field(gt=0, le=100000)
    unit: str = Field(min_length=1, max_length=40)


class ContributionInput(BaseModel):
    quantity: int = Field(gt=0, le=1000)
    note: str = Field(default="", max_length=500)


def organisation_data(org, private=False):
    data = {
        "id": org.id,
        "name": org.name,
        "organisation_type": org.organisation_type,
        "description": org.description,
        "location": org.location,
        "website": org.website,
        "status": org.status
    }

    if private:
        data["owner_id"] = org.owner_id
        data["registration_number"] = org.registration_number
        data["review_note"] = org.review_note

    return data


@router.post("/organisations", status_code=201)
def apply_organisation(
    data: OrganisationInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    existing = db.query(Organisation).filter(
        Organisation.owner_id == user.id
    ).first()

    if existing:
        raise HTTPException(
            409,
            "An organisation application already exists."
        )

    org = Organisation(
        owner_id=user.id,
        **data.model_dump()
    )

    db.add(org)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Application already exists.")

    db.refresh(org)

    return organisation_data(org, private=True)


@router.get("/organisations/me")
def my_organisation(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    org = db.query(Organisation).filter(
        Organisation.owner_id == user.id
    ).first()

    return organisation_data(org, private=True) if org else None


@router.get("/organisations")
def public_organisations(
    db: Session = Depends(get_db)
):
    organisations = db.query(Organisation).filter(
        Organisation.status == "approved"
    ).order_by(Organisation.id.desc()).limit(100).all()

    return [
        organisation_data(org)
        for org in organisations
    ]


@router.get("/admin/applications")
def applications(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    return [
        organisation_data(org, private=True)
        for org in db.query(Organisation).filter(
            Organisation.status == "pending"
        ).order_by(Organisation.id.desc()).limit(100).all()
    ]


@router.patch("/admin/applications/{org_id}")
def review_organisation(
    org_id: int,
    data: OrganisationDecision,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    org = db.get(Organisation, org_id)

    if not org:
        raise HTTPException(404, "Organisation not found.")

    if org.owner_id == admin.id:
        raise HTTPException(
            403,
            "Administrators cannot approve their own applications."
        )

    if org.status != "pending":
        raise HTTPException(409, "Application already reviewed.")

    if not data.note.strip():
        raise HTTPException(400, "A review note is required.")

    org.status = data.status
    org.review_note = data.note.strip()

    db.commit()

    return {"success": True}


@router.post("/campaigns", status_code=201)
def create_campaign(
    data: CampaignInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    org = db.query(Organisation).filter(
        Organisation.owner_id == user.id,
        Organisation.status == "approved"
    ).first()

    if not org:
        raise HTTPException(
            403,
            "An approved organisation is required."
        )

    campaign = DonationCampaign(
        organisation_id=org.id,
        **data.model_dump()
    )

    db.add(campaign)
    db.commit()
    db.refresh(campaign)

    return {"id": campaign.id, "success": True}


@router.get("/campaigns")
def campaigns(
    db: Session = Depends(get_db)
):
    rows = db.query(DonationCampaign, Organisation).join(
        Organisation,
        Organisation.id == DonationCampaign.organisation_id
    ).filter(
        Organisation.status == "approved",
        DonationCampaign.status == "active"
    ).order_by(
        DonationCampaign.id.desc()
    ).limit(100).all()

    result = []

    for campaign, org in rows:
        pledged = db.query(
            func.coalesce(
                func.sum(CampaignContribution.quantity), 0
            )
        ).filter(
            CampaignContribution.campaign_id == campaign.id,
            CampaignContribution.status == "pledged"
        ).scalar()

        received = db.query(
            func.coalesce(
                func.sum(CampaignContribution.quantity), 0
            )
        ).filter(
            CampaignContribution.campaign_id == campaign.id,
            CampaignContribution.status == "received"
        ).scalar()

        result.append({
            "id": campaign.id,
            "organisation": org.name,
            "organisation_id": org.id,
            "title": campaign.title,
            "description": campaign.description,
            "category": campaign.category,
            "location": campaign.location,
            "unit": campaign.unit,
            "target_quantity": campaign.target_quantity,
            "pledged": pledged,
            "received": received,
            "status": campaign.status
        })

    return result


@router.post("/campaigns/{campaign_id}/contribute")
def contribute(
    campaign_id: int,
    data: ContributionInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    campaign = db.get(DonationCampaign, campaign_id)

    if not campaign or campaign.status != "active":
        raise HTTPException(404, "Campaign unavailable.")

    org = db.get(Organisation, campaign.organisation_id)

    if not org or org.status != "approved":
        raise HTTPException(404, "Campaign unavailable.")

    if org.owner_id == user.id:
        raise HTTPException(
            400,
            "You cannot pledge to your own campaign."
        )

    contribution = CampaignContribution(
        campaign_id=campaign.id,
        user_id=user.id,
        **data.model_dump()
    )

    db.add(contribution)
    db.commit()
    db.refresh(contribution)

    return {
        "id": contribution.id,
        "status": contribution.status
    }


@router.get("/campaigns/{campaign_id}/contributions")
def campaign_contributions(
    campaign_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    campaign = db.get(DonationCampaign, campaign_id)

    if not campaign:
        raise HTTPException(404, "Campaign not found.")

    org = db.get(Organisation, campaign.organisation_id)

    if not org or org.owner_id != user.id:
        raise HTTPException(403, "Access denied.")

    return [
        {
            "id": item.id,
            "quantity": item.quantity,
            "note": item.note,
            "status": item.status
        }
        for item in db.query(CampaignContribution).filter(
            CampaignContribution.campaign_id == campaign_id
        ).all()
    ]


@router.patch("/contributions/{contribution_id}/receive")
def receive_contribution(
    contribution_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    contribution = db.get(
        CampaignContribution,
        contribution_id
    )

    if not contribution:
        raise HTTPException(404, "Contribution not found.")

    campaign = db.get(
        DonationCampaign,
        contribution.campaign_id
    )

    org = db.get(
        Organisation,
        campaign.organisation_id
    )

    if (
        not org
        or org.owner_id != user.id
        or org.status != "approved"
    ):
        raise HTTPException(403, "Access denied.")

    contribution.status = "received"

    db.commit()

    return {"success": True}
