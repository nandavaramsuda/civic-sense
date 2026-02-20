"""
CivicSense - Feed API endpoints.
Location-hierarchy based feed: neighborhood → area → city → state.
"""
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import desc, func

from app.db.database import get_db
from app.models.models import Post, Like, Poll, PostStatus, PostType, Location, LocationType, User
from app.schemas.schemas import PostFeedResponse, PostResponse
from app.services.auth_service import get_optional_user
from app.api.posts import _build_post_response

router = APIRouter(prefix="/feed", tags=["Feed"])

POST_LOAD_OPTIONS = [
    joinedload(Post.author),
    joinedload(Post.location),
    joinedload(Post.poll).joinedload(Poll.options),
    joinedload(Post.poll).joinedload(Poll.votes),
    joinedload(Post.likes),
]


def _paginate(query, page: int, page_size: int):
    total = query.count()
    posts = query.offset((page - 1) * page_size).limit(page_size).all()
    return posts, total


def _apply_sort(query, sort: str):
    if sort == "trending":
        return query.order_by(desc(Post.like_count + Post.comment_count), desc(Post.created_at))
    return query.order_by(desc(Post.created_at))


@router.get("/", response_model=PostFeedResponse)
async def get_feed(
    location_id: Optional[str] = Query(None, description="Filter by location ID"),
    location_type: Optional[str] = Query(None, description="neighborhood|area|city|state"),
    post_type: Optional[str] = Query(None),
    sort: str = Query("latest", description="latest|trending"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=50),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Main feed endpoint. If location_id is given, scope to that location
    (and all its descendants). Otherwise return all published posts.
    """
    query = (
        db.query(Post)
        .options(*POST_LOAD_OPTIONS)
        .filter(Post.status == PostStatus.PUBLISHED)
    )

    if location_id:
        # Get all descendant location IDs
        loc_ids = _get_descendant_ids(db, location_id)
        loc_ids.add(location_id)
        query = query.filter(Post.location_id.in_(loc_ids))

    if post_type:
        try:
            query = query.filter(Post.post_type == PostType(post_type))
        except ValueError:
            pass

    query = _apply_sort(query, sort)
    posts, total = _paginate(query, page, page_size)

    return PostFeedResponse(
        posts=[_build_post_response(p, current_user) for p in posts],
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get("/nearby", response_model=PostFeedResponse)
async def get_nearby_feed(
    lat: float = Query(...),
    lng: float = Query(...),
    sort: str = Query("latest"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=50),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Location-aware feed. Returns posts in order:
    1. Neighborhood-level posts
    2. Area-level posts
    3. City-level posts
    4. State-level posts
    """
    from app.services.location_service import resolve_location_hierarchy
    hierarchy = resolve_location_hierarchy(db, lat, lng)

    all_posts = []
    seen_ids = set()

    # Fetch from each hierarchy level, most local first
    for level_key in ["neighborhood", "area", "city", "state"]:
        loc = hierarchy.get(level_key)
        if not loc:
            continue

        level_posts = (
            db.query(Post)
            .options(*POST_LOAD_OPTIONS)
            .filter(Post.status == PostStatus.PUBLISHED, Post.location_id == loc.id)
            .order_by(desc(Post.created_at))
            .limit(50)
            .all()
        )
        for p in level_posts:
            if str(p.id) not in seen_ids:
                seen_ids.add(str(p.id))
                all_posts.append(p)

    # Apply sort
    if sort == "trending":
        all_posts.sort(key=lambda p: (p.like_count + p.comment_count), reverse=True)
    else:
        all_posts.sort(key=lambda p: p.created_at, reverse=True)

    total = len(all_posts)
    start = (page - 1) * page_size
    end = start + page_size
    page_posts = all_posts[start:end]

    return PostFeedResponse(
        posts=[_build_post_response(p, current_user) for p in page_posts],
        total=total,
        page=page,
        page_size=page_size,
        has_more=end < total,
    )


def _get_descendant_ids(db: Session, location_id: str) -> set:
    """Recursively get all child location IDs."""
    result = set()
    children = db.query(Location).filter(Location.parent_id == location_id).all()
    for child in children:
        child_id = str(child.id)
        result.add(child_id)
        result.update(_get_descendant_ids(db, child_id))
    return result
