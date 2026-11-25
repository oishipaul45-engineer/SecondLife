from fastapi import APIRouter, Depends, Form, File, UploadFile
from fastapi import HTTPException, Response
from sqlalchemy.orm import Session
from pydantic import ValidationError

from .database import get_db
from .models import User, Listing, ListingImage
from .schemas import ListingCreate, ListingResponse
from .security import get_current_user
from .image_utils import process_image, MAX_IMAGES, MAX_FILE_SIZE

router = APIRouter(tags=["Photographs"])


@router.post(
    "/listings/with-images",
    response_model=ListingResponse,
    status_code=201
)
def create_with_images(
    data: str = Form(...),
    images: list[UploadFile] = File(default=[]),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    try:
        payload = ListingCreate.model_validate_json(data)

    except ValidationError:
        raise HTTPException(
            status_code=422,
            detail="Please check all listing details."
        )

    if len(images) > MAX_IMAGES:
        raise HTTPException(
            status_code=400,
            detail="You may upload up to four photographs."
        )

    if payload.kind == "donation" and not images:
        raise HTTPException(
            status_code=400,
            detail="Please add at least one photograph of your donation."
        )

    processed = []

    for photo in images:

        try:
            raw = photo.file.read(MAX_FILE_SIZE + 1)

            processed.append(process_image(raw))

        finally:
            photo.file.close()

    listing = Listing(
        **payload.model_dump(),
        owner_id=user.id
    )

    db.add(listing)
    db.flush()

    for position, (image_id, content) in enumerate(processed):

        db.add(
            ListingImage(
                id=image_id,
                listing_id=listing.id,
                content=content,
                position=position
            )
        )

    db.commit()
    db.refresh(listing)

    return listing


@router.get("/listing-images/{image_id}")
def get_image(
    image_id: str,
    db: Session = Depends(get_db)
):

    image = db.get(ListingImage, image_id)

    if image is None:
        raise HTTPException(
            status_code=404,
            detail="Photograph not found."
        )

    return Response(
        content=image.content,
        media_type="image/webp",
        headers={
            "Cache-Control": "public, max-age=300",
            "X-Content-Type-Options": "nosniff"
        }
    )

@router.put(
    "/listings/{listing_id}/edit",
    response_model=ListingResponse
)
def edit_listing(
    listing_id: int,
    data: str = Form(...),
    retained: str = Form("[]"),
    images: list[UploadFile] = File(default=[]),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    import json

    listing = db.get(Listing, listing_id)

    if listing is None:
        raise HTTPException(
            status_code=404,
            detail="Listing not found."
        )

    if listing.owner_id != user.id:
        raise HTTPException(
            status_code=403,
            detail="You do not own this listing."
        )

    from .models import Connection

    if db.query(Connection).filter(
        Connection.listing_id == listing_id,
        Connection.status == "completed"
    ).first():
        raise HTTPException(
            409,
            "Completed listings cannot be edited."
        )

    try:
        payload = ListingCreate.model_validate_json(data)
        retained_ids = json.loads(retained)

    except (ValidationError, ValueError):
        raise HTTPException(
            status_code=422,
            detail="Please check the listing details."
        )

    if not isinstance(retained_ids, list) or not all(
        isinstance(value, str) for value in retained_ids
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid photograph selection."
        )

    existing = {photo.id: photo for photo in listing.photos}

    if (
        len(set(retained_ids)) != len(retained_ids)
        or any(photo_id not in existing for photo_id in retained_ids)
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid photograph selection."
        )

    total = len(retained_ids) + len(images)

    if total > MAX_IMAGES:
        raise HTTPException(
            status_code=400,
            detail="A listing can contain up to four photographs."
        )

    if payload.kind != listing.kind:
        raise HTTPException(
            status_code=400,
            detail="The listing type cannot be changed."
        )

    if listing.kind == "donation" and total == 0:
        raise HTTPException(
            status_code=400,
            detail="Please keep at least one photograph."
        )

    processed = []

    for photo in images:
        try:
            processed.append(
                process_image(photo.file.read(MAX_FILE_SIZE + 1))
            )
        finally:
            photo.file.close()

    for key, value in payload.model_dump().items():
        setattr(listing, key, value)

    for photo in list(listing.photos):
        if photo.id not in retained_ids:
            listing.photos.remove(photo)

    for position, photo_id in enumerate(retained_ids):
        existing[photo_id].position = position

    for position, (image_id, content) in enumerate(
        processed,
        start=len(retained_ids)
    ):
        listing.photos.append(
            ListingImage(
                id=image_id,
                content=content,
                position=position
            )
        )

    db.commit()
    db.refresh(listing)

    return listing
