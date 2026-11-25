from datetime import datetime
from typing import Literal

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    ConfigDict
)


class UserCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str = Field(min_length=2, max_length=100)

    email: EmailStr

    password: str = Field(min_length=8, max_length=128)

    location: str = Field(default="", max_length=100)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    location: str
    created_at: datetime


class PublicUser(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class ListingCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(min_length=2, max_length=100)

    category: Literal[
        "Books",
        "Clothing",
        "Furniture",
        "Electronics",
        "Transport",
        "Other"
    ]

    condition: Literal[
        "Like new",
        "Good",
        "Fair",
        "Any usable condition"
    ]

    location: str = Field(min_length=2, max_length=100)

    description: str = Field(min_length=5, max_length=500)

    kind: Literal["donation", "request"]


class ListingStatus(BaseModel):
    available: bool


class ListingResponse(ListingCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    owner_id: int
    available: bool
    created_at: datetime
    owner: PublicUser
    image_urls: list[str] = Field(default_factory=list)
