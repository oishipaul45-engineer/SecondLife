
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from .database import get_db
from .models import (
    User, Listing, Connection, ExchangeConfirmation
)
from .security import get_current_user

router = APIRouter(
    prefix="/impact",
    tags=["Impact"]
)


def find_connection(cid, user, db):
    connection = db.get(Connection, cid)

    if not connection or user.id not in (
        connection.sender_id,
        connection.receiver_id
    ):
        raise HTTPException(404, "Connection not found.")

    return connection


def participants(connection):
    if connection.listing.kind == "donation":
        return connection.receiver_id, connection.sender_id

    return connection.sender_id, connection.receiver_id


def confirmation_status(connection, user, db):
    donor_id, recipient_id = participants(connection)

    confirmed = {
        row.user_id
        for row in db.query(ExchangeConfirmation).filter(
            ExchangeConfirmation.connection_id == connection.id
        ).all()
    }

    return {
        "connection_id": connection.id,
        "status": connection.status,
        "donor_confirmed": donor_id in confirmed,
        "recipient_confirmed": recipient_id in confirmed,
        "my_confirmed": user.id in confirmed,
        "my_role": "donor" if user.id == donor_id else "recipient"
    }


@router.get("/connections/{cid}")
def exchange_status(
    cid: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    connection = find_connection(cid, user, db)

    return confirmation_status(connection, user, db)


@router.post("/connections/{cid}/confirm")
def confirm_exchange(
    cid: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    connection = find_connection(cid, user, db)

    if connection.status == "completed":
        return confirmation_status(connection, user, db)

    # Acquire a write lock on the accepted connection.
    count = db.query(Connection).filter(
        Connection.id == cid,
        Connection.status == "accepted"
    ).update(
        {Connection.status: "accepted"},
        synchronize_session=False
    )

    if count != 1:
        db.rollback()
        raise HTTPException(
            409,
            "Only accepted connections can be confirmed."
        )

    db.refresh(connection)

    existing = db.query(ExchangeConfirmation).filter(
        ExchangeConfirmation.connection_id == cid,
        ExchangeConfirmation.user_id == user.id
    ).first()

    if not existing:
        db.add(ExchangeConfirmation(
            connection_id=cid,
            user_id=user.id
        ))

        db.flush()

    confirmed = {
        row.user_id
        for row in db.query(ExchangeConfirmation).filter(
            ExchangeConfirmation.connection_id == cid
        ).all()
    }

    donor_id, recipient_id = participants(connection)

    if donor_id in confirmed and recipient_id in confirmed:
        connection.status = "completed"
        connection.listing.available = False

        db.query(Connection).filter(
            Connection.listing_id == connection.listing_id,
            Connection.id != cid,
            Connection.status == "pending"
        ).update(
            {Connection.status: "declined"},
            synchronize_session=False
        )

    db.commit()
    db.refresh(connection)

    return confirmation_status(connection, user, db)


@router.get("/me")
def my_impact(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    records = db.query(Connection).filter(
        Connection.status == "completed",
        or_(
            Connection.sender_id == user.id,
            Connection.receiver_id == user.id
        )
    ).order_by(Connection.id.desc()).all()

    given = 0
    received = 0
    helped = set()
    history = []

    for connection in records:
        donor_id, recipient_id = participants(connection)
        is_donor = donor_id == user.id

        if is_donor:
            given += 1
            helped.add(recipient_id)
        else:
            received += 1

        history.append({
            "id": connection.id,
            "title": connection.listing.title,
            "direction": "given" if is_donor else "received",
            "category": connection.listing.category
        })

    return {
        "given": given,
        "received": received,
        "people_helped": len(helped),
        "completed": len(records),
        "history": history
    }
