"""
CivicSense - Pydantic schemas for request/response validation.
"""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, EmailStr, field_validator
import uuid

from app.models.models import PostType, PostStatus, LocationType


# ─── Location ─────────────────────────────────────────────────────────────────

class LocationBase(BaseModel):
    name: str
    type: LocationType
    state_name: Optional[str] = None
    city_name: Optional[str] = None
    country: str = "India"


class LocationResponse(LocationBase):
    id: uuid.UUID
    parent_id: Optional[uuid.UUID] = None
    created_at: datetime

    class Config:
        from_attributes = True


class LocationHierarchy(BaseModel):
    neighborhood: Optional[LocationResponse] = None
    area: Optional[LocationResponse] = None
    city: Optional[LocationResponse] = None
    state: Optional[LocationResponse] = None


# ─── User ─────────────────────────────────────────────────────────────────────

class UserRegister(BaseModel):
    display_name: str
    password: str
    email: Optional[EmailStr] = None
    phone_number: Optional[str] = None
    home_location_id: Optional[uuid.UUID] = None

    @field_validator("email", "phone_number", mode="before")
    @classmethod
    def at_least_one_contact(cls, v):
        return v

    def model_post_init(self, __context):
        if not self.email and not self.phone_number:
            raise ValueError("Either email or phone_number is required")


class UserLogin(BaseModel):
    identifier: str   # email or phone
    password: str


class UserResponse(BaseModel):
    id: uuid.UUID
    display_name: str
    email: Optional[str] = None
    phone_number: Optional[str] = None
    avatar_url: Optional[str] = None
    bio: Optional[str] = None
    is_verified: bool
    home_location_id: Optional[uuid.UUID] = None
    current_lat: Optional[float] = None
    current_lng: Optional[float] = None
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# ─── Poll ─────────────────────────────────────────────────────────────────────

class PollOptionCreate(BaseModel):
    option_text: str


class PollCreate(BaseModel):
    question: str
    options: List[PollOptionCreate]
    duration: str = "3d"   # "1d", "3d", "7d"


class PollOptionResponse(BaseModel):
    id: uuid.UUID
    option_text: str
    vote_count: int
    order_index: int
    percentage: float = 0.0

    class Config:
        from_attributes = True


class PollResponse(BaseModel):
    id: uuid.UUID
    question: str
    options: List[PollOptionResponse]
    total_votes: int = 0
    expires_at: datetime
    user_voted_option_id: Optional[uuid.UUID] = None
    is_expired: bool = False

    class Config:
        from_attributes = True


# ─── Post ─────────────────────────────────────────────────────────────────────

class PostCreate(BaseModel):
    post_type: PostType
    title: str
    content: str
    location_id: Optional[uuid.UUID] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    address: Optional[str] = None
    tags: List[str] = []
    is_anonymous: bool = False
    media_urls: List[str] = []
    poll: Optional[PollCreate] = None


class PostResponse(BaseModel):
    id: uuid.UUID
    post_type: PostType
    title: str
    content: str
    address: Optional[str] = None
    tags: List[str] = []
    media_urls: List[str] = []
    is_anonymous: bool
    status: PostStatus
    like_count: int
    comment_count: int
    view_count: int
    ai_summary: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    author: Optional[UserResponse] = None
    location: Optional[LocationResponse] = None
    poll: Optional[PollResponse] = None
    is_liked: bool = False

    class Config:
        from_attributes = True


class PostFeedResponse(BaseModel):
    posts: List[PostResponse]
    total: int
    page: int
    page_size: int
    has_more: bool


# ─── Comment ──────────────────────────────────────────────────────────────────

class CommentCreate(BaseModel):
    content: str
    parent_id: Optional[uuid.UUID] = None


class CommentResponse(BaseModel):
    id: uuid.UUID
    content: str
    like_count: int
    created_at: datetime
    author: Optional[UserResponse] = None
    replies: List["CommentResponse"] = []

    class Config:
        from_attributes = True


CommentResponse.model_rebuild()


# ─── AI ───────────────────────────────────────────────────────────────────────

class AIWriteRequest(BaseModel):
    user_input: str
    post_type: str
    location: Optional[str] = None


class AIWriteResponse(BaseModel):
    title: str
    content: str
    tags: List[str] = []


class AISummaryResponse(BaseModel):
    summary: str
    generated_at: datetime


class ModerationResult(BaseModel):
    is_safe: bool
    confidence: float
    reason: str
    flagged_categories: List[str] = []


# ─── Location GPS resolve ──────────────────────────────────────────────────────

class GPSRequest(BaseModel):
    latitude: float
    longitude: float


class UpdateLocationRequest(BaseModel):
    latitude: float
    longitude: float


class NominatimLocationCreate(BaseModel):
    name: str
    lat: float
    lng: float
    state_name: Optional[str] = None
    country_name: str = "India"


# ─── OTP / Google Auth ────────────────────────────────────────────────────────

class OTPSendRequest(BaseModel):
    phone: str


class OTPVerifyRequest(BaseModel):
    phone: str
    otp: str
    display_name: Optional[str] = None   # Optional: set a name for new users


class GoogleLoginRequest(BaseModel):
    id_token: str
