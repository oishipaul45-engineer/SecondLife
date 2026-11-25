from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    ForeignKey,
    DateTime,
    Boolean
)

from sqlalchemy.orm import relationship

from .database import Base


def utc_now():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    full_name = Column(String(100), nullable=False)

    email = Column(
        String(255),
        unique=True,
        index=True,
        nullable=False
    )

    password_hash = Column(String(255), nullable=False)

    location = Column(String(100), default="", nullable=False)

    created_at = Column(DateTime(timezone=True), default=utc_now)

    listings = relationship(
        "Listing",
        back_populates="owner",
        cascade="all, delete-orphan"
    )


class Listing(Base):
    __tablename__ = "listings"

    id = Column(Integer, primary_key=True, index=True)

    owner_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    title = Column(String(100), nullable=False)

    category = Column(String(50), nullable=False, index=True)

    condition = Column(String(50), nullable=False)

    location = Column(String(100), nullable=False)

    description = Column(Text, nullable=False)

    kind = Column(String(20), nullable=False, index=True)

    available = Column(Boolean, default=True, nullable=False)

    created_at = Column(DateTime(timezone=True), default=utc_now)

    owner = relationship("User", back_populates="listings")

# SecondLife photograph storage

from sqlalchemy import LargeBinary


class ListingImage(Base):
    __tablename__ = "listing_images"

    id = Column(String(32), primary_key=True)

    listing_id = Column(
        Integer,
        ForeignKey("listings.id"),
        nullable=False,
        index=True
    )

    content = Column(LargeBinary, nullable=False)

    position = Column(Integer, default=0, nullable=False)


Listing.photos = relationship(
    ListingImage,
    cascade="all, delete-orphan",
    order_by=ListingImage.position
)


def listing_image_urls(listing):
    return [
        f"/listing-images/{photo.id}"
        for photo in listing.photos
    ]


Listing.image_urls = property(listing_image_urls)



from sqlalchemy import UniqueConstraint, Index, text


class Connection(Base):
    __tablename__ = "connections"

    __table_args__ = (
        UniqueConstraint("listing_id", "sender_id"),
        Index(
            "uq_accepted_connection",
            "listing_id",
            unique=True,
            sqlite_where=text("status = 'accepted'"),
            postgresql_where=text("status = 'accepted'")
        ),
    )

    id = Column(Integer, primary_key=True)

    listing_id = Column(
        Integer, ForeignKey("listings.id"),
        nullable=False, index=True
    )

    sender_id = Column(
        Integer, ForeignKey("users.id"),
        nullable=False, index=True
    )

    receiver_id = Column(
        Integer, ForeignKey("users.id"),
        nullable=False, index=True
    )

    note = Column(Text, nullable=False)

    status = Column(
        String(20),
        default="pending",
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )

    listing = relationship(
        "Listing",
        back_populates="connections"
    )

    sender = relationship(
        "User", foreign_keys=[sender_id]
    )

    receiver = relationship(
        "User", foreign_keys=[receiver_id]
    )

    messages = relationship(
        "CommunityMessage",
        cascade="all, delete-orphan",
        order_by="CommunityMessage.id"
    )


class CommunityMessage(Base):
    __tablename__ = "community_messages"

    id = Column(Integer, primary_key=True)

    connection_id = Column(
        Integer,
        ForeignKey("connections.id"),
        nullable=False,
        index=True
    )

    sender_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    content = Column(Text, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )

    sender = relationship("User")


Listing.connections = relationship(
    Connection,
    cascade="all, delete-orphan",
    back_populates="listing"
)



class ExchangeConfirmation(Base):
    __tablename__ = "exchange_confirmations"

    id = Column(Integer, primary_key=True)

    connection_id = Column(
        Integer,
        ForeignKey("connections.id"),
        nullable=False,
        index=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )

    __table_args__ = (
        UniqueConstraint(
            "connection_id",
            "user_id",
            name="uq_exchange_confirmation"
        ),
    )


Connection.confirmations = relationship(
    ExchangeConfirmation,
    cascade="all, delete-orphan"
)


class NotificationRead(Base):
    __tablename__ = "notification_reads"

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        primary_key=True
    )

    event_key = Column(
        String(120),
        primary_key=True
    )

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )


class UserBlock(Base):
    __tablename__ = "user_blocks"

    blocker_id = Column(
        Integer,
        ForeignKey("users.id"),
        primary_key=True
    )

    blocked_id = Column(
        Integer,
        ForeignKey("users.id"),
        primary_key=True
    )

    created_at = Column(DateTime(timezone=True), default=utc_now)


class CommunityReport(Base):
    __tablename__ = "community_reports"

    id = Column(Integer, primary_key=True)

    reporter_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    target_type = Column(String(20), nullable=False)
    target_id = Column(Integer, nullable=False)
    reason = Column(String(60), nullable=False)
    details = Column(Text, nullable=False, default="")
    status = Column(String(20), nullable=False, default="pending")

    created_at = Column(DateTime(timezone=True), default=utc_now)

    __table_args__ = (
        UniqueConstraint(
            "reporter_id",
            "target_type",
            "target_id",
            name="uq_community_report"
        ),
    )


class AdminMembership(Base):
    __tablename__ = "admin_memberships"

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        primary_key=True
    )

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )


class ModerationAudit(Base):
    __tablename__ = "moderation_audit"

    id = Column(Integer, primary_key=True)

    admin_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    report_id = Column(
        Integer,
        ForeignKey("community_reports.id"),
        nullable=False
    )

    previous_status = Column(String(30), nullable=False)
    new_status = Column(String(30), nullable=False)

    note = Column(Text, nullable=False, default="")

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )


class Organisation(Base):
    __tablename__ = "organisations"

    id = Column(Integer, primary_key=True)

    owner_id = Column(
        Integer,
        ForeignKey("users.id"),
        unique=True,
        nullable=False
    )

    name = Column(String(150), nullable=False)
    organisation_type = Column(String(50), nullable=False)
    description = Column(Text, nullable=False)
    location = Column(String(150), nullable=False)
    website = Column(String(250), nullable=False, default="")
    registration_number = Column(String(100), nullable=False, default="")
    status = Column(String(20), nullable=False, default="pending")
    review_note = Column(Text, nullable=False, default="")

    created_at = Column(DateTime(timezone=True), default=utc_now)


class DonationCampaign(Base):
    __tablename__ = "donation_campaigns"

    id = Column(Integer, primary_key=True)

    organisation_id = Column(
        Integer,
        ForeignKey("organisations.id"),
        nullable=False,
        index=True
    )

    title = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(50), nullable=False)
    location = Column(String(150), nullable=False)
    target_quantity = Column(Integer, nullable=False)
    unit = Column(String(40), nullable=False)
    status = Column(String(20), nullable=False, default="active")

    created_at = Column(DateTime(timezone=True), default=utc_now)


class CampaignContribution(Base):
    __tablename__ = "campaign_contributions"

    id = Column(Integer, primary_key=True)

    campaign_id = Column(
        Integer,
        ForeignKey("donation_campaigns.id"),
        nullable=False,
        index=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    quantity = Column(Integer, nullable=False)
    note = Column(Text, nullable=False, default="")
    status = Column(String(20), nullable=False, default="pledged")

    created_at = Column(DateTime(timezone=True), default=utc_now)


class AccountSuspension(Base):
    __tablename__ = "account_suspensions"

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        primary_key=True
    )

    admin_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    reason = Column(Text, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )


class ListingRestriction(Base):
    __tablename__ = "listing_restrictions"

    listing_id = Column(
        Integer,
        ForeignKey("listings.id"),
        primary_key=True
    )

    admin_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    reason = Column(Text, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )


class EnforcementAudit(Base):
    __tablename__ = "enforcement_audit"

    id = Column(Integer, primary_key=True)

    admin_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    target_type = Column(String(20), nullable=False)
    target_id = Column(Integer, nullable=False)
    action = Column(String(30), nullable=False)
    reason = Column(Text, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )
