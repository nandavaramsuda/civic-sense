"""
CivicSense - Posts API endpoints.
"""
import os
import uuid as uuid_lib
from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status, UploadFile, File
from sqlalchemy.orm import Session, joinedload

from app.db.database import get_db
from app.models.models import Post, Like, Comment, Poll, PollOption, PollVote, PostStatus, User
from app.schemas.schemas import (
    PostCreate, PostResponse, CommentCreate, CommentResponse,
    AISummaryResponse, ModerationResult,
)
from app.services.auth_service import get_current_user, get_optional_user
from app.services.ai_service import validate_post, generate_summary
from app.core.config import settings

router = APIRouter(prefix="/posts", tags=["Posts"])

DURATION_MAP = {"1d": 1, "3d": 3, "7d": 7}


def _build_post_response(post: Post, current_user: Optional[User] = None) -> dict:
    """Build full PostResponse dict with poll percentages and like status."""
    data = {
        "id": post.id,
        "post_type": post.post_type,
        "title": post.title,
        "content": post.content,
        "address": post.address,
        "tags": post.tags or [],
        "media_urls": post.media_urls or [],
        "is_anonymous": post.is_anonymous,
        "status": post.status,
        "like_count": post.like_count,
        "comment_count": post.comment_count,
        "view_count": post.view_count,
        "ai_summary": post.ai_summary,
        "created_at": post.created_at,
        "updated_at": post.updated_at,
        "author": None if post.is_anonymous else post.author,
        "location": post.location,
        "is_liked": False,
        "poll": None,
    }

    # Check if current user liked this post
    if current_user and post.likes:
        data["is_liked"] = any(str(like.user_id) == str(current_user.id) for like in post.likes)

    # Build poll response with percentages
    if post.poll:
        poll = post.poll
        total_votes = sum(opt.vote_count for opt in poll.options)
        options = []
        for opt in poll.options:
            pct = round((opt.vote_count / total_votes * 100) if total_votes > 0 else 0, 1)
            options.append({
                "id": opt.id,
                "option_text": opt.option_text,
                "vote_count": opt.vote_count,
                "order_index": opt.order_index,
                "percentage": pct,
            })
        user_voted = None
        if current_user and poll.votes:
            for vote in poll.votes:
                if str(vote.user_id) == str(current_user.id):
                    user_voted = vote.poll_option_id
                    break
        data["poll"] = {
            "id": poll.id,
            "question": poll.question,
            "options": options,
            "total_votes": total_votes,
            "expires_at": poll.expires_at,
            "user_voted_option_id": user_voted,
            "is_expired": poll.expires_at < datetime.utcnow(),
        }

    return data


@router.post("/", response_model=PostResponse, status_code=status.HTTP_201_CREATED)
async def create_post(
    data: PostCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # AI moderation
    moderation = await validate_post(data.title, data.content)
    post_status = PostStatus.PUBLISHED if moderation.get("is_safe", True) else PostStatus.REJECTED
    moderation_note = moderation.get("reason") if not moderation.get("is_safe", True) else None

    post = Post(
        user_id=current_user.id,
        location_id=data.location_id,
        post_type=data.post_type,
        title=data.title,
        content=data.content,
        media_urls=data.media_urls,
        tags=data.tags,
        latitude=data.latitude,
        longitude=data.longitude,
        address=data.address,
        is_anonymous=data.is_anonymous,
        status=post_status,
        moderation_note=moderation_note,
    )
    db.add(post)
    db.flush()

    # Create poll if provided
    if data.poll:
        days = DURATION_MAP.get(data.poll.duration, 3)
        poll = Poll(
            post_id=post.id,
            question=data.poll.question,
            expires_at=datetime.utcnow() + timedelta(days=days),
        )
        db.add(poll)
        db.flush()
        for i, opt in enumerate(data.poll.options):
            db.add(PollOption(
                poll_id=poll.id,
                option_text=opt.option_text,
                order_index=i,
            ))

    db.commit()
    db.refresh(post)

    # Reload with all relationships
    post = (
        db.query(Post)
        .options(
            joinedload(Post.author),
            joinedload(Post.location),
            joinedload(Post.poll).joinedload(Poll.options),
            joinedload(Post.poll).joinedload(Poll.votes),
            joinedload(Post.likes),
        )
        .filter(Post.id == post.id)
        .first()
    )
    return _build_post_response(post, current_user)


@router.get("/{post_id}", response_model=PostResponse)
async def get_post(
    post_id: str,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    post = (
        db.query(Post)
        .options(
            joinedload(Post.author),
            joinedload(Post.location),
            joinedload(Post.poll).joinedload(Poll.options),
            joinedload(Post.poll).joinedload(Poll.votes),
            joinedload(Post.likes),
        )
        .filter(Post.id == post_id, Post.status == PostStatus.PUBLISHED)
        .first()
    )
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    # Increment view count
    post.view_count = (post.view_count or 0) + 1
    db.commit()

    return _build_post_response(post, current_user)


@router.post("/{post_id}/like")
async def toggle_like(
    post_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = db.query(Post).filter(Post.id == post_id, Post.status == PostStatus.PUBLISHED).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    existing = db.query(Like).filter(Like.post_id == post_id, Like.user_id == current_user.id).first()
    if existing:
        db.delete(existing)
        post.like_count = max(0, (post.like_count or 0) - 1)
        liked = False
    else:
        db.add(Like(post_id=post.id, user_id=current_user.id))
        post.like_count = (post.like_count or 0) + 1
        liked = True

    db.commit()
    return {"liked": liked, "like_count": post.like_count}


@router.post("/{post_id}/comment", response_model=CommentResponse, status_code=status.HTTP_201_CREATED)
async def add_comment(
    post_id: str,
    data: CommentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = db.query(Post).filter(Post.id == post_id, Post.status == PostStatus.PUBLISHED).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    comment = Comment(
        post_id=post.id,
        user_id=current_user.id,
        parent_id=data.parent_id,
        content=data.content,
    )
    db.add(comment)
    post.comment_count = (post.comment_count or 0) + 1
    db.commit()
    db.refresh(comment)
    return comment


@router.get("/{post_id}/comments", response_model=list[CommentResponse])
async def get_comments(
    post_id: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=50),
    db: Session = Depends(get_db),
):
    offset = (page - 1) * page_size
    comments = (
        db.query(Comment)
        .options(joinedload(Comment.author), joinedload(Comment.replies).joinedload(Comment.author))
        .filter(Comment.post_id == post_id, Comment.parent_id == None)
        .order_by(Comment.created_at.asc())
        .offset(offset)
        .limit(page_size)
        .all()
    )
    return comments


@router.get("/{post_id}/summary", response_model=AISummaryResponse)
async def get_summary(post_id: str, db: Session = Depends(get_db)):
    post = (
        db.query(Post)
        .options(joinedload(Post.comments).joinedload(Comment.author))
        .filter(Post.id == post_id, Post.status == PostStatus.PUBLISHED)
        .first()
    )
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    # Return cached summary if available
    if post.ai_summary:
        return AISummaryResponse(summary=post.ai_summary, generated_at=post.ai_summary_generated_at)

    # Generate new summary
    comment_texts = [c.content for c in post.comments[:10]]
    summary = await generate_summary(post.title, post.content, comment_texts)

    if summary:
        post.ai_summary = summary
        post.ai_summary_generated_at = datetime.utcnow()
        db.commit()
        return AISummaryResponse(summary=summary, generated_at=post.ai_summary_generated_at)

    raise HTTPException(status_code=503, detail="AI summary service unavailable")


@router.post("/{post_id}/poll/vote")
async def vote_poll(
    post_id: str,
    option_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = db.query(Post).filter(Post.id == post_id, Post.status == PostStatus.PUBLISHED).first()
    if not post or not post.poll:
        raise HTTPException(status_code=404, detail="Poll not found")

    poll = post.poll
    if poll.expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Poll has expired")

    # Check already voted
    existing = db.query(PollVote).filter(
        PollVote.poll_id == poll.id, PollVote.user_id == current_user.id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Already voted")

    option = db.query(PollOption).filter(PollOption.id == option_id, PollOption.poll_id == poll.id).first()
    if not option:
        raise HTTPException(status_code=404, detail="Option not found")

    db.add(PollVote(poll_id=poll.id, poll_option_id=option.id, user_id=current_user.id))
    option.vote_count += 1
    db.commit()
    return {"status": "voted", "option_id": option_id}


# ─── Media Upload ─────────────────────────────────────────────────────────────

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
ALLOWED_VIDEO_TYPES = {"video/mp4", "video/quicktime", "video/webm"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024   # 10 MB
MAX_VIDEO_BYTES = 100 * 1024 * 1024  # 100 MB


@router.post("/upload-media")
async def upload_media(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """Upload an image or video file. Returns the public URL."""
    content_type = file.content_type or ""

    if content_type in ALLOWED_IMAGE_TYPES:
        max_bytes = MAX_IMAGE_BYTES
        media_type = "image"
    elif content_type in ALLOWED_VIDEO_TYPES:
        max_bytes = MAX_VIDEO_BYTES
        media_type = "video"
    else:
        raise HTTPException(status_code=400, detail="Unsupported file type. Allowed: jpg, png, gif, webp, mp4, mov, webm")

    content = await file.read()
    if len(content) > max_bytes:
        limit_mb = max_bytes // (1024 * 1024)
        raise HTTPException(status_code=400, detail=f"File too large. Maximum {limit_mb}MB for {media_type}s.")

    ext = (file.filename or "file").rsplit(".", 1)[-1].lower()
    filename = f"{uuid_lib.uuid4().hex}.{ext}"
    filepath = os.path.join(settings.MEDIA_UPLOAD_DIR, filename)

    with open(filepath, "wb") as f:
        f.write(content)

    return {"url": f"/media/{filename}", "type": media_type, "filename": filename}
