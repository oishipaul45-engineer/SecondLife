
import re
import unicodedata

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .database import get_db
from .models import User, Listing, Connection, UserBlock
from .security import get_current_user
from .schemas import ListingResponse
from sqlalchemy import or_

router = APIRouter(
    prefix="/matching",
    tags=["Smart Matching"]
)

STOP_WORDS = {
    "a", "an", "the", "is", "are", "of", "for",
    "and", "or", "to", "in", "on", "with",
    "i", "my", "me", "you", "your", "it",
    "this", "that", "need", "want", "looking",
    "available", "donation", "request", "please",
    "good", "condition", "used", "very"
}

ALIASES = {
    "books": "book",
    "textbooks": "book",
    "textbook": "book",
    "guidebooks": "book",
    "guidebook": "book",
    "cycles": "bicycle",
    "cycle": "bicycle",
    "bikes": "bicycle",
    "chairs": "chair",
    "tables": "table",
    "laptops": "laptop",
    "clothes": "clothing",
    "shirts": "shirt",
    "trousers": "pants",
    "maths": "mathematics",
    "math": "mathematics",
    "calcutta": "kolkata"
}


def tokens(value, remove_stop=True):
    normalized = unicodedata.normalize(
        "NFKC",
        value or ""
    ).casefold()

    words = re.findall(r"[^\W_]+", normalized)

    return {
        ALIASES.get(word, word)
        for word in words
        if len(word) > 1
        and (not remove_stop or word not in STOP_WORDS)
    }


def similarity(first, second):
    if not first or not second:
        return 0.0

    return len(first & second) / len(first | second)



def match_score(source, candidate):
    score = 0
    reasons = []

    same_category = source.category == candidate.category

    source_title = tokens(source.title)
    candidate_title = tokens(candidate.title)

    source_description = tokens(
        (source.title or "") + " " + (source.description or "")
    )

    candidate_description = tokens(
        (candidate.title or "") + " " + (candidate.description or "")
    )

    title_similarity = similarity(
        source_title,
        candidate_title
    )

    description_similarity = similarity(
        source_description,
        candidate_description
    )

    # Category is helpful, but not mandatory.
    if same_category:
        score += 20
        reasons.append("Same category")

    # Give item names the highest importance.
    score += round(title_similarity * 50)

    if title_similarity == 1:
        reasons.append("Exact item name match")
    elif title_similarity >= 0.5:
        reasons.append("Similar item names")

    # Recognize identical names across different categories.
    if not same_category and title_similarity == 1:
        score += 15
        reasons.append("Relevant across categories")

    score += round(description_similarity * 10)

    shared = sorted(
        source_description & candidate_description
    )

    if shared:
        reasons.append(
            "Related words: " + ", ".join(shared[:5])
        )

    first_location = tokens(
        source.location,
        remove_stop=False
    )

    second_location = tokens(
        candidate.location,
        remove_stop=False
    )

    location_points = round(
        similarity(first_location, second_location) * 20
    )

    score += location_points

    if location_points == 20:
        reasons.append("Matching locality")
    elif location_points > 0:
        reasons.append("Related location")

    # Prevent irrelevant cross-category recommendations.
    if not same_category and title_similarity < 0.5:
        return 0, []

    if not shared:
        return 0, []

    return min(score, 100), reasons


@router.get("/me")
def my_matches(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    blocks = db.query(UserBlock).filter(
        or_(
            UserBlock.blocker_id == user.id,
            UserBlock.blocked_id == user.id
        )
    ).all()

    excluded_users = {user.id}

    for block in blocks:
        excluded_users.add(block.blocker_id)
        excluded_users.add(block.blocked_id)

    reserved = db.query(Connection.listing_id).filter(
        Connection.status.in_(["accepted", "completed"])
    )

    my_listings = db.query(Listing).filter(
        Listing.owner_id == user.id,
        Listing.available.is_(True),
        ~Listing.id.in_(reserved)
    ).all()

    candidates = db.query(Listing).filter(
        Listing.available.is_(True),
        ~Listing.owner_id.in_(excluded_users),
        ~Listing.id.in_(reserved)
    ).all()

    contacted = {
        row.listing_id
        for row in db.query(Connection).filter(
            Connection.sender_id == user.id
        ).all()
    }

    results = []

    for source in my_listings:
        matches = []

        for candidate in candidates:

            if source.kind == candidate.kind:
                continue

            if candidate.id in contacted:
                continue

            score, reasons = match_score(
                source, candidate
            )

            if score < 45:
                continue

            matches.append({
                "score": score,
                "reasons": reasons,
                "listing": ListingResponse.model_validate(
                    candidate,
                    from_attributes=True
                ).model_dump(mode="json")
            })

        matches.sort(
            key=lambda item: (
                item["score"],
                item["listing"]["id"]
            ),
            reverse=True
        )

        results.append({
            "source_id": source.id,
            "source_title": source.title,
            "source_kind": source.kind,
            "matches": matches[:8]
        })

    return {
        "groups": results,
        "total": sum(
            len(group["matches"])
            for group in results
        )
    }
