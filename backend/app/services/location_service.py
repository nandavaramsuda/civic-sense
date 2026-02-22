"""
CivicSense - Location service.
Resolves GPS coordinates to location hierarchy and handles feed scoping.
"""
import math
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.models import Location, LocationType


def haversine_distance(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Return distance in kilometers between two GPS points."""
    R = 6371
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def find_nearest_location(db: Session, lat: float, lng: float, loc_type: LocationType) -> Optional[Location]:
    """Find the nearest location of a given type to the given GPS coordinates."""
    locations = db.query(Location).filter(Location.type == loc_type).all()
    if not locations:
        return None

    nearest = None
    min_dist = float("inf")
    for loc in locations:
        if loc.geometry is None:
            continue
        # Extract lat/lng from PostGIS geometry
        try:
            from geoalchemy2.shape import to_shape
            point = to_shape(loc.geometry)
            dist = haversine_distance(lat, lng, point.y, point.x)
            if dist < min_dist:
                min_dist = dist
                nearest = loc
        except Exception:
            continue
    return nearest


MAX_RESOLVE_KM = 500.0  # If nearest city is farther than this, we have no data for that region


def _location_distance(loc: Location, lat: float, lng: float) -> Optional[float]:
    """Return distance in km from loc to given coords, or None if no geometry."""
    if loc.geometry is None:
        return None
    try:
        from geoalchemy2.shape import to_shape
        point = to_shape(loc.geometry)
        return haversine_distance(lat, lng, point.y, point.x)
    except Exception:
        return None


def resolve_location_hierarchy(db: Session, lat: float, lng: float) -> dict:
    """
    Given GPS coords, return the full location hierarchy:
    { neighborhood, area, city, state }
    Returns all nulls if nearest city is beyond MAX_RESOLVE_KM.
    """
    city = find_nearest_location(db, lat, lng, LocationType.CITY)

    # If nearest city is too far away we have no data for this region
    if city:
        dist = _location_distance(city, lat, lng)
        if dist is not None and dist > MAX_RESOLVE_KM:
            city = None

    state = find_nearest_location(db, lat, lng, LocationType.STATE)
    area = None
    neighborhood = None

    if city:
        # Find nearest area within that city
        areas = db.query(Location).filter(
            Location.type == LocationType.AREA,
            Location.parent_id == city.id
        ).all()
        min_dist = float("inf")
        for a in areas:
            if a.geometry is None:
                continue
            try:
                from geoalchemy2.shape import to_shape
                point = to_shape(a.geometry)
                dist = haversine_distance(lat, lng, point.y, point.x)
                if dist < min_dist:
                    min_dist = dist
                    area = a
            except Exception:
                continue

    if area:
        # Find nearest neighborhood within that area
        neighborhoods = db.query(Location).filter(
            Location.type == LocationType.NEIGHBORHOOD,
            Location.parent_id == area.id
        ).all()
        min_dist = float("inf")
        for n in neighborhoods:
            if n.geometry is None:
                continue
            try:
                from geoalchemy2.shape import to_shape
                point = to_shape(n.geometry)
                dist = haversine_distance(lat, lng, point.y, point.x)
                if dist < min_dist:
                    min_dist = dist
                    neighborhood = n
            except Exception:
                continue

    return {
        "neighborhood": neighborhood,
        "area": area,
        "city": city,
        "state": state,
    }


def get_location_by_id(db: Session, location_id: str) -> Optional[Location]:
    return db.query(Location).filter(Location.id == location_id).first()


def get_locations_by_type(db: Session, loc_type: LocationType) -> list:
    return db.query(Location).filter(Location.type == loc_type).order_by(Location.name).all()


def get_children(db: Session, parent_id: str) -> list:
    return db.query(Location).filter(Location.parent_id == parent_id).order_by(Location.name).all()


def find_or_create_from_nominatim(
    db: Session, name: str, lat: float, lng: float,
    state_name: Optional[str], country_name: str
) -> Location:
    """
    Find or create a city Location from Nominatim geocoding data.
    Also creates the parent state if it doesn't exist yet.
    """
    from geoalchemy2.elements import WKTElement

    # Check if city already exists (same name + country)
    existing = (
        db.query(Location)
        .filter(
            Location.name == name,
            Location.type == LocationType.CITY,
            Location.country == country_name,
        )
        .first()
    )
    if existing:
        return existing

    # Find or create parent state
    state = None
    if state_name:
        state = (
            db.query(Location)
            .filter(Location.name == state_name, Location.type == LocationType.STATE)
            .first()
        )
        if not state:
            state = Location(
                name=state_name,
                type=LocationType.STATE,
                country=country_name,
                geometry=WKTElement(f"POINT({lng} {lat})", srid=4326),
            )
            db.add(state)
            db.flush()

    city = Location(
        name=name,
        type=LocationType.CITY,
        parent_id=state.id if state else None,
        state_name=state_name,
        country=country_name,
        geometry=WKTElement(f"POINT({lng} {lat})", srid=4326),
    )
    db.add(city)
    db.commit()
    db.refresh(city)
    return city
