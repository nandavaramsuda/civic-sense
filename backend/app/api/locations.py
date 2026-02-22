"""
CivicSense - Location API endpoints.
"""
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import LocationType
from app.schemas.schemas import LocationResponse, LocationHierarchy, GPSRequest, NominatimLocationCreate
from app.services.location_service import (
    resolve_location_hierarchy, get_locations_by_type,
    get_location_by_id, get_children, find_or_create_from_nominatim,
)

router = APIRouter(prefix="/locations", tags=["Locations"])


@router.post("/resolve", response_model=LocationHierarchy)
async def resolve_gps(data: GPSRequest, db: Session = Depends(get_db)):
    """Given GPS coordinates, return the full location hierarchy."""
    hierarchy = resolve_location_hierarchy(db, data.latitude, data.longitude)
    return LocationHierarchy(
        neighborhood=hierarchy["neighborhood"],
        area=hierarchy["area"],
        city=hierarchy["city"],
        state=hierarchy["state"],
    )


@router.get("/states", response_model=list[LocationResponse])
async def get_states(db: Session = Depends(get_db)):
    return get_locations_by_type(db, LocationType.STATE)


@router.get("/cities", response_model=list[LocationResponse])
async def get_cities(
    state_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    if state_id:
        return get_children(db, state_id)
    return get_locations_by_type(db, LocationType.CITY)


@router.get("/areas", response_model=list[LocationResponse])
async def get_areas(city_id: str = Query(...), db: Session = Depends(get_db)):
    return get_children(db, city_id)


@router.get("/neighborhoods", response_model=list[LocationResponse])
async def get_neighborhoods(area_id: str = Query(...), db: Session = Depends(get_db)):
    return get_children(db, area_id)


@router.get("/search", response_model=list[LocationResponse])
async def search_locations(
    q: str = Query(..., min_length=2),
    db: Session = Depends(get_db),
):
    from app.models.models import Location
    return (
        db.query(Location)
        .filter(Location.name.ilike(f"%{q}%"))
        .order_by(Location.type, Location.name)
        .limit(20)
        .all()
    )


@router.post("/from-nominatim", response_model=LocationResponse)
async def create_from_nominatim(data: NominatimLocationCreate, db: Session = Depends(get_db)):
    """Find or create a city location from Nominatim geocoding result."""
    return find_or_create_from_nominatim(
        db,
        name=data.name,
        lat=data.lat,
        lng=data.lng,
        state_name=data.state_name,
        country_name=data.country_name,
    )


@router.get("/{location_id}", response_model=LocationResponse)
async def get_location(location_id: str, db: Session = Depends(get_db)):
    loc = get_location_by_id(db, location_id)
    if not loc:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Location not found")
    return loc
