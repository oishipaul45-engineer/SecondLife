
from sqlalchemy import select
from sqlalchemy.orm import with_loader_criteria
from sqlalchemy import event
from sqlalchemy.orm import Session

from .models import (
    Listing,
    ListingRestriction,
    AccountSuspension
)


@event.listens_for(Session, "do_orm_execute")
def apply_listing_restrictions(state):

    if not state.is_select:
        return

    if state.session.info.get("moderation_access"):
        return

    state.statement = state.statement.options(
        with_loader_criteria(
            Listing,
            lambda listing: (
                ~listing.id.in_(
                    select(ListingRestriction.listing_id)
                )
                &
                ~listing.owner_id.in_(
                    select(AccountSuspension.user_id)
                )
            ),
            include_aliases=True
        )
    )
