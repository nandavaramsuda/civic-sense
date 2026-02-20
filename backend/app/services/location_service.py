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


def resolve_location_hierarchy(db: Session, lat: float, lng: float) -> dict:
    """
    Given GPS coords, return the full location hierarchy:
    { neighborhood, area, city, state }
    """
    city = find_nearest_location(db, lat, lng, LocationType.CITY)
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
