import os
from contextlib import asynccontextmanager

from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
    Query,
    Response
)

from fastapi.middleware.cors import CORSMiddleware

from sqlalchemy import or_
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from .database import Base, engine, get_db
from .models import User, Listing

from .schemas import (
    UserCreate,
    UserLogin,
    UserResponse,
    TokenResponse,
    ListingCreate,
    ListingResponse,
    ListingStatus
)

from .security import (
    hash_password,
    verify_password,
    create_token,
    get_current_user
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="SecondLife API",
    version="0.1.0",
    description="Less waste. More humanity.",
    lifespan=lifespan
)


from .security_middleware import SecurityMiddleware

app.add_middleware(SecurityMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=(
        [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:5174",
            "http://127.0.0.1:5174"
        ]
        + [
            origin.strip().rstrip("/")
            for origin in os.getenv(
                "SECONDLIFE_ALLOWED_ORIGINS", ""
            ).split(",")
            if origin.strip()
        ]
    ),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)


@app.get("/")
def home():
    return {
        "name": "SecondLife API",
        "message": "Good things deserve another story.",
        "status": "online"
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.post(
    "/auth/signup",
    response_model=TokenResponse,
    status_code=201,
    tags=["Authentication"]
)
def signup(
    data: UserCreate,
    db: Session = Depends(get_db)
):

    email = str(data.email).strip().lower()

    existing = db.query(User).filter(
        User.email == email
    ).first()

    if existing:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists."
        )

    user = User(
        full_name=data.full_name,
        email=email,
        password_hash=hash_password(data.password),
        location=data.location
    )

    db.add(user)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Unable to create account. Email may already exist."
        )

    db.refresh(user)

    return {
        "access_token": create_token(user.id),
        "token_type": "bearer",
        "user": user
    }


@app.post(
    "/auth/login",
    response_model=TokenResponse,
    tags=["Authentication"]
)
def login(
    data: UserLogin,
    db: Session = Depends(get_db)
):

    user = db.query(User).filter(
        User.email == str(data.email).strip().lower()
    ).first()

    if user is None or not verify_password(
        data.password,
        user.password_hash
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password."
        )

    return {
        "access_token": create_token(user.id),
        "token_type": "bearer",
        "user": user
    }


@app.get(
    "/auth/me",
    response_model=UserResponse,
    tags=["Authentication"]
)
def my_profile(
    user: User = Depends(get_current_user)
):
    return user


@app.get(
    "/listings",
    response_model=list[ListingResponse],
    tags=["Listings"]
)
def get_listings(
    category: str | None = None,
    kind: str | None = None,
    search: str | None = Query(default=None, max_length=100),
    location: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db)
):

    query = db.query(Listing).filter(
        Listing.available.is_(True)
    )

    if category and category != "All":
        query = query.filter(
            Listing.category == category
        )

    if kind and kind != "all":
        query = query.filter(
            Listing.kind == kind
        )

    if location:
        query = query.filter(
            Listing.location.ilike(f"%{location}%")
        )

    if search:
        term = f"%{search}%"

        query = query.filter(
            or_(
                Listing.title.ilike(term),
                Listing.description.ilike(term),
                Listing.location.ilike(term)
            )
        )

    return query.order_by(
        Listing.created_at.desc()
    ).offset(offset).limit(limit).all()


@app.get(
    "/listings/mine",
    response_model=list[ListingResponse],
    tags=["Listings"]
)
def my_listings(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    return db.query(Listing).filter(
        Listing.owner_id == user.id
    ).order_by(
        Listing.created_at.desc()
    ).all()


@app.post(
    "/listings",
    response_model=ListingResponse,
    status_code=201,
    tags=["Listings"]
)
def create_listing(
    data: ListingCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    listing = Listing(
        **data.model_dump(),
        owner_id=user.id
    )

    db.add(listing)
    db.commit()
    db.refresh(listing)

    return listing


@app.get(
    "/listings/{listing_id}",
    response_model=ListingResponse,
    tags=["Listings"]
)
def get_listing(
    listing_id: int,
    db: Session = Depends(get_db)
):

    listing = db.get(Listing, listing_id)

    if listing is None or not listing.available:
        raise HTTPException(
            status_code=404,
            detail="Listing not found."
        )

    return listing


@app.patch(
    "/listings/{listing_id}/status",
    response_model=ListingResponse,
    tags=["Listings"]
)
def update_status(
    listing_id: int,
    data: ListingStatus,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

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

    if data.available and db.query(Connection).filter(
        Connection.listing_id == listing_id,
        Connection.status == "completed"
    ).first():
        raise HTTPException(
            409,
            "Completed donations cannot be reopened."
        )

    listing.available = data.available

    db.commit()
    db.refresh(listing)

    return listing


@app.delete(
    "/listings/{listing_id}",
    status_code=204,
    tags=["Listings"]
)
def delete_listing(
    listing_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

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
        Connection.status.in_(["accepted", "completed"])
    ).first():
        raise HTTPException(
            409,
            "Active or completed exchanges cannot be deleted."
        )

    db.delete(listing)
    db.commit()

    return Response(status_code=204)

from .image_routes import router as image_router

app.include_router(image_router)



from .community_routes import router as community_router

app.include_router(community_router)



from .impact_routes import router as impact_router

app.include_router(impact_router)


from .notification_routes import router as notification_router

app.include_router(notification_router)


from .safety_routes import router as safety_router

app.include_router(safety_router)


from .matching_routes import router as matching_router

app.include_router(matching_router)


from .admin_routes import router as admin_router

app.include_router(admin_router)


from .together_routes import router as together_router

app.include_router(together_router)


from .moderation_routes import router as moderation_router

app.include_router(moderation_router)


from . import enforcement
