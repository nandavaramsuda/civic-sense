"""
CivicSense - SQLAlchemy ORM Models
"""
import uuid
from datetime import datetime
from sqlalchemy import (
    Column, String, Text, Boolean, Integer, Float,
    DateTime, ForeignKey, Enum, JSON, UniqueConstraint, Index
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from geoalchemy2 import Geometry
import enum

from app.db.database import Base


# ─── Enums ────────────────────────────────────────────────────────────────────

class LocationType(str, enum.Enum):
    NEIGHBORHOOD = "neighborhood"
    AREA         = "area"
    CITY         = "city"
    STATE        = "state"
    COUNTRY      = "country"


class PostType(str, enum.Enum):
    DIGITAL_STRIKE   = "digital_strike"
    CIVIC_ISSUE      = "civic_issue"
    EVENT            = "event"
    POLITICAL_EVENT  = "political_event"
    GENERAL          = "general"


class PostStatus(str, enum.Enum):
    PENDING_MODERATION = "pending_moderation"
    PUBLISHED          = "published"
    REJECTED           = "rejected"


class PollDuration(str, enum.Enum):
    ONE_DAY    = "1d"
    THREE_DAYS = "3d"
    SEVEN_DAYS = "7d"


# ─── Location (hierarchical: neighborhood → area → city → state) ──────────────

class Location(Base):
    __tablename__ = "locations"

    id            = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name          = Column(String(255), nullable=False, index=True)
    type          = Column(Enum(LocationType), nullable=False, index=True)
    parent_id     = Column(UUID(as_uuid=True), ForeignKey("locations.id"), nullable=True)

    # Denormalized fields for quick queries
    state_name    = Column(String(100), nullable=True)
    city_name     = Column(String(100), nullable=True)
    country       = Column(String(100), nullable=False, default="India")

    # PostGIS geometry
    geometry      = Column(Geometry(geometry_type="GEOMETRY", srid=4326), nullable=True)

    created_at    = Column(DateTime, default=datetime.utcnow)

    # Relationships
    parent        = relationship("Location", remote_side=[id], back_populates="children")
    children      = relationship("Location", back_populates="parent")
    posts         = relationship("Post", back_populates="location")
    residents     = relationship("User", back_populates="home_location")

    __table_args__ = (
        Index("ix_locations_type_parent", "type", "parent_id"),
    )

    def __repr__(self):
        return f"<Location {self.name} ({self.type})>"


# ─── User ─────────────────────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id               = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email            = Column(String(255), unique=True, nullable=True, index=True)
    phone_number     = Column(String(20), unique=True, nullable=True, index=True)
    password_hash    = Column(String(255), nullable=True)   # nullable: OTP/Google users have no password
    google_id        = Column(String(255), unique=True, nullable=True, index=True)
    display_name     = Column(String(100), nullable=False)
    avatar_url       = Column(String(500), nullable=True)
    bio              = Column(Text, nullable=True)

    # Location
    home_location_id = Column(UUID(as_uuid=True), ForeignKey("locations.id"), nullable=True)
    current_lat      = Column(Float, nullable=True)
    current_lng      = Column(Float, nullable=True)

    # Flags
    is_verified      = Column(Boolean, default=False)
    is_active        = Column(Boolean, default=True)

    created_at       = Column(DateTime, default=datetime.utcnow)
    updated_at       = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    home_location    = relationship("Location", back_populates="residents")
    posts            = relationship("Post", back_populates="author", cascade="all, delete-orphan")
    comments         = relationship("Comment", back_populates="author", cascade="all, delete-orphan")
    likes            = relationship("Like", back_populates="user", cascade="all, delete-orphan")
    poll_votes       = relationship("PollVote", back_populates="user", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<User {self.display_name}>"


# ─── Post ─────────────────────────────────────────────────────────────────────

class Post(Base):
    __tablename__ = "posts"

    id                      = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id                 = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    location_id             = Column(UUID(as_uuid=True), ForeignKey("locations.id"), nullable=True)

    post_type               = Column(Enum(PostType), nullable=False, index=True)
    title                   = Column(String(255), nullable=False)
    content                 = Column(Text, nullable=False)
    media_urls              = Column(JSON, default=list)
    tags                    = Column(JSON, default=list)

    # Exact GPS of the post
    latitude                = Column(Float, nullable=True)
    longitude               = Column(Float, nullable=True)
    address                 = Column(String(500), nullable=True)

    # Status & moderation
    status                  = Column(Enum(PostStatus), default=PostStatus.PENDING_MODERATION, index=True)
    moderation_note         = Column(Text, nullable=True)
    is_anonymous            = Column(Boolean, default=False)

    # Engagement counters (denormalized for speed)
    like_count              = Column(Integer, default=0)
    comment_count           = Column(Integer, default=0)
    view_count              = Column(Integer, default=0)

    # AI
    ai_summary              = Column(Text, nullable=True)
    ai_summary_generated_at = Column(DateTime, nullable=True)

    created_at              = Column(DateTime, default=datetime.utcnow, index=True)
    updated_at              = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    author                  = relationship("User", back_populates="posts")
    location                = relationship("Location", back_populates="posts")
    comments                = relationship("Comment", back_populates="post", cascade="all, delete-orphan")
    likes                   = relationship("Like", back_populates="post", cascade="all, delete-orphan")
    poll                    = relationship("Poll", back_populates="post", uselist=False, cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_posts_location_status", "location_id", "status"),
        Index("ix_posts_type_status", "post_type", "status"),
    )

    def __repr__(self):
        return f"<Post {self.title[:30]} ({self.post_type})>"


# ─── Comment ──────────────────────────────────────────────────────────────────

class Comment(Base):
    __tablename__ = "comments"

    id         = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    post_id    = Column(UUID(as_uuid=True), ForeignKey("posts.id"), nullable=False, index=True)
    user_id    = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    parent_id  = Column(UUID(as_uuid=True), ForeignKey("comments.id"), nullable=True)
    content    = Column(Text, nullable=False)
    like_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    post       = relationship("Post", back_populates="comments")
    author     = relationship("User", back_populates="comments")
    parent     = relationship("Comment", remote_side=[id], back_populates="replies")
    replies    = relationship("Comment", back_populates="parent")

    def __repr__(self):
        return f"<Comment {str(self.id)[:8]}>"


# ─── Like ─────────────────────────────────────────────────────────────────────

class Like(Base):
    __tablename__ = "likes"

    id         = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    post_id    = Column(UUID(as_uuid=True), ForeignKey("posts.id"), nullable=False)
    user_id    = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    post       = relationship("Post", back_populates="likes")
    user       = relationship("User", back_populates="likes")

    __table_args__ = (
        UniqueConstraint("post_id", "user_id", name="uq_like_post_user"),
    )


# ─── Poll ─────────────────────────────────────────────────────────────────────

class Poll(Base):
    __tablename__ = "polls"

    id         = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    post_id    = Column(UUID(as_uuid=True), ForeignKey("posts.id"), nullable=False, unique=True)
    question   = Column(String(500), nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    post       = relationship("Post", back_populates="poll")
    options    = relationship("PollOption", back_populates="poll", cascade="all, delete-orphan", order_by="PollOption.order_index")
    votes      = relationship("PollVote", back_populates="poll", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Poll {self.question[:40]}>"


class PollOption(Base):
    __tablename__ = "poll_options"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    poll_id     = Column(UUID(as_uuid=True), ForeignKey("polls.id"), nullable=False, index=True)
    option_text = Column(String(255), nullable=False)
    vote_count  = Column(Integer, default=0)
    order_index = Column(Integer, nullable=False, default=0)

    # Relationships
    poll        = relationship("Poll", back_populates="options")
    votes       = relationship("PollVote", back_populates="option")


class PollVote(Base):
    __tablename__ = "poll_votes"

    id               = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    poll_id          = Column(UUID(as_uuid=True), ForeignKey("polls.id"), nullable=False)
    poll_option_id   = Column(UUID(as_uuid=True), ForeignKey("poll_options.id"), nullable=False)
    user_id          = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    created_at       = Column(DateTime, default=datetime.utcnow)

    # Relationships
    poll             = relationship("Poll", back_populates="votes")
    option           = relationship("PollOption", back_populates="votes")
    user             = relationship("User", back_populates="poll_votes")

    __table_args__ = (
        UniqueConstraint("poll_id", "user_id", name="uq_poll_vote_user"),
    )
