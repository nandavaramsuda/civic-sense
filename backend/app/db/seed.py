"""
CivicSense - Database seed script.
Seeds location hierarchy and sample data.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(__file__))))

from sqlalchemy.orm import Session
from app.db.database import SessionLocal, engine
from app.models.models import Base, Location, User, Post, Comment, Like, LocationType, PostType, PostStatus
from app.services.auth_service import hash_password
from geoalchemy2.shape import from_shape
from shapely.geometry import Point
import uuid


# ─── Location hierarchy data ──────────────────────────────────────────────────

LOCATION_DATA = [
    # ── Karnataka ──────────────────────────────────────────────────────────────
    {
        "name": "Karnataka", "type": LocationType.STATE, "state_name": "Karnataka",
        "lat": 15.3173, "lng": 75.7139,
        "cities": [
            {
                "name": "Bengaluru", "lat": 12.9716, "lng": 77.5946,
                "areas": [
                    {"name": "Indiranagar",  "lat": 12.9784, "lng": 77.6408,
                     "neighborhoods": ["Indiranagar 100ft Road", "CMH Road", "Defense Colony"]},
                    {"name": "Koramangala",  "lat": 12.9352, "lng": 77.6245,
                     "neighborhoods": ["Koramangala 1st Block", "Koramangala 5th Block", "Koramangala 8th Block"]},
                    {"name": "Whitefield",   "lat": 12.9698, "lng": 77.7499,
                     "neighborhoods": ["ITPL", "Marathahalli", "Kadugodi"]},
                    {"name": "Jayanagar",    "lat": 12.9308, "lng": 77.5838,
                     "neighborhoods": ["Jayanagar 4th Block", "JP Nagar", "Banashankari"]},
                    {"name": "HSR Layout",   "lat": 12.9116, "lng": 77.6389,
                     "neighborhoods": ["HSR Sector 1", "HSR Sector 7", "Agara"]},
                ]
            },
            {
                "name": "Mysuru", "lat": 12.2958, "lng": 76.6394,
                "areas": [
                    {"name": "Vijayanagar", "lat": 12.3200, "lng": 76.6100, "neighborhoods": ["Vijayanagar 1st Stage"]},
                    {"name": "Kuvempunagar", "lat": 12.2800, "lng": 76.6500, "neighborhoods": ["Kuvempunagar Main"]},
                ]
            },
        ]
    },
    # ── Telangana ──────────────────────────────────────────────────────────────
    {
        "name": "Telangana", "type": LocationType.STATE, "state_name": "Telangana",
        "lat": 18.1124, "lng": 79.0193,
        "cities": [
            {
                "name": "Hyderabad", "lat": 17.3850, "lng": 78.4867,
                "areas": [
                    {"name": "Banjara Hills", "lat": 17.4156, "lng": 78.4347,
                     "neighborhoods": ["Road No. 10", "Road No. 12", "Jubilee Hills"]},
                    {"name": "Gachibowli",    "lat": 17.4401, "lng": 78.3489,
                     "neighborhoods": ["DLF Cyber City", "Nanakramguda", "Financial District"]},
                    {"name": "Madhapur",      "lat": 17.4486, "lng": 78.3908,
                     "neighborhoods": ["Hitech City", "Kondapur", "Raidurgam"]},
                    {"name": "Secunderabad",  "lat": 17.4399, "lng": 78.4983,
                     "neighborhoods": ["Paradise", "SD Road", "Bowenpally"]},
                ]
            },
        ]
    },
    # ── Maharashtra ────────────────────────────────────────────────────────────
    {
        "name": "Maharashtra", "type": LocationType.STATE, "state_name": "Maharashtra",
        "lat": 19.7515, "lng": 75.7139,
        "cities": [
            {
                "name": "Mumbai", "lat": 19.0760, "lng": 72.8777,
                "areas": [
                    {"name": "Andheri",   "lat": 19.1136, "lng": 72.8697,
                     "neighborhoods": ["Andheri West", "Andheri East", "Versova"]},
                    {"name": "Bandra",    "lat": 19.0596, "lng": 72.8295,
                     "neighborhoods": ["Bandra West", "Linking Road", "Carter Road"]},
                    {"name": "Powai",     "lat": 19.1176, "lng": 72.9060,
                     "neighborhoods": ["Hiranandani", "IIT Powai", "Chandivali"]},
                ]
            },
            {
                "name": "Pune", "lat": 18.5204, "lng": 73.8567,
                "areas": [
                    {"name": "Koregaon Park", "lat": 18.5362, "lng": 73.8940,
                     "neighborhoods": ["KP Lane 1", "KP Lane 5", "North Main Road"]},
                    {"name": "Kothrud",       "lat": 18.5074, "lng": 73.8077,
                     "neighborhoods": ["Kothrud Main", "Chandani Chowk", "Warje"]},
                ]
            },
        ]
    },
    # ── Tamil Nadu ─────────────────────────────────────────────────────────────
    {
        "name": "Tamil Nadu", "type": LocationType.STATE, "state_name": "Tamil Nadu",
        "lat": 11.1271, "lng": 78.6569,
        "cities": [
            {
                "name": "Chennai", "lat": 13.0827, "lng": 80.2707,
                "areas": [
                    {"name": "T Nagar",     "lat": 13.0418, "lng": 80.2341,
                     "neighborhoods": ["Pondy Bazaar", "Usman Road", "GN Chetty Road"]},
                    {"name": "Anna Nagar",  "lat": 13.0891, "lng": 80.2096,
                     "neighborhoods": ["Anna Nagar East", "Anna Nagar West", "2nd Avenue"]},
                    {"name": "Velachery",   "lat": 12.9815, "lng": 80.2180,
                     "neighborhoods": ["Velachery Main", "Vijayanagar", "Taramani"]},
                ]
            },
        ]
    },
    # ── Delhi ──────────────────────────────────────────────────────────────────
    {
        "name": "Delhi", "type": LocationType.STATE, "state_name": "Delhi",
        "lat": 28.7041, "lng": 77.1025,
        "cities": [
            {
                "name": "New Delhi", "lat": 28.6139, "lng": 77.2090,
                "areas": [
                    {"name": "Connaught Place", "lat": 28.6315, "lng": 77.2167,
                     "neighborhoods": ["Block A", "Inner Circle", "Janpath"]},
                    {"name": "Lajpat Nagar",    "lat": 28.5672, "lng": 77.2434,
                     "neighborhoods": ["Lajpat Nagar 1", "Lajpat Nagar 2", "Central Market"]},
                ]
            },
        ]
    },
]


def make_point(lat: float, lng: float):
    return from_shape(Point(lng, lat), srid=4326)


def seed_locations(db: Session) -> dict:
    """Seed location hierarchy. Returns dict of name -> Location object."""
    location_map = {}

    for state_data in LOCATION_DATA:
        # State
        state = Location(
            name=state_data["name"],
            type=LocationType.STATE,
            state_name=state_data["name"],
            country="India",
            geometry=make_point(state_data["lat"], state_data["lng"]),
        )
        db.add(state)
        db.flush()
        location_map[state_data["name"]] = state

        for city_data in state_data.get("cities", []):
            # City
            city = Location(
                name=city_data["name"],
                type=LocationType.CITY,
                parent_id=state.id,
                state_name=state_data["name"],
                city_name=city_data["name"],
                country="India",
                geometry=make_point(city_data["lat"], city_data["lng"]),
            )
            db.add(city)
            db.flush()
            location_map[city_data["name"]] = city

            for area_data in city_data.get("areas", []):
                # Area
                area = Location(
                    name=area_data["name"],
                    type=LocationType.AREA,
                    parent_id=city.id,
                    state_name=state_data["name"],
                    city_name=city_data["name"],
                    country="India",
                    geometry=make_point(area_data["lat"], area_data["lng"]),
                )
                db.add(area)
                db.flush()
                location_map[area_data["name"]] = area

                for n_name in area_data.get("neighborhoods", []):
                    # Neighborhood (approximate position offset from area)
                    nbhd = Location(
                        name=n_name,
                        type=LocationType.NEIGHBORHOOD,
                        parent_id=area.id,
                        state_name=state_data["name"],
                        city_name=city_data["name"],
                        country="India",
                        geometry=make_point(
                            area_data["lat"] + 0.005,
                            area_data["lng"] + 0.005,
                        ),
                    )
                    db.add(nbhd)
                    db.flush()
                    location_map[n_name] = nbhd

    db.commit()
    print(f"  ✓ Seeded {len(location_map)} locations")
    return location_map


def seed_users(db: Session, location_map: dict) -> list:
    users_data = [
        {
            "email": "rahul@example.com",
            "display_name": "Rahul Sharma",
            "home": "Koramangala",
            "lat": 12.9352, "lng": 77.6245,
        },
        {
            "email": "priya@example.com",
            "display_name": "Priya Nair",
            "home": "Banjara Hills",
            "lat": 17.4156, "lng": 78.4347,
        },
        {
            "email": "amit@example.com",
            "display_name": "Amit Verma",
            "home": "Bandra",
            "lat": 19.0596, "lng": 72.8295,
        },
        {
            "email": "divya@example.com",
            "display_name": "Divya Menon",
            "home": "T Nagar",
            "lat": 13.0418, "lng": 80.2341,
        },
    ]

    users = []
    for ud in users_data:
        home_loc = location_map.get(ud["home"])
        user = User(
            email=ud["email"],
            password_hash=hash_password("Password@123"),
            display_name=ud["display_name"],
            home_location_id=home_loc.id if home_loc else None,
            current_lat=ud["lat"],
            current_lng=ud["lng"],
            is_verified=True,
            is_active=True,
        )
        db.add(user)

    db.commit()
    db.flush()
    users = db.query(User).all()
    print(f"  ✓ Seeded {len(users)} users")
    return users


def seed_posts(db: Session, users: list, location_map: dict):
    posts_data = [
        {
            "title": "Pothole on Indiranagar 100ft Road causing accidents",
            "content": "There's a massive pothole near the Indiranagar signal that has been causing accidents for the past 2 weeks. BBMP has been notified but no action taken. Vehicles are damaged daily. Urgent action needed!",
            "post_type": PostType.DIGITAL_STRIKE,
            "location": "Indiranagar 100ft Road",
            "lat": 12.9784, "lng": 77.6408,
            "tags": ["pothole", "BBMP", "roads", "safety"],
            "user_idx": 0,
        },
        {
            "title": "Community cleanup drive - Koramangala Park",
            "content": "Join us this Sunday 7AM at Koramangala 5th Block park for a community cleanup. Bring gloves and bags. Let's make our neighborhood clean and green! Free breakfast for volunteers.",
            "post_type": PostType.EVENT,
            "location": "Koramangala 5th Block",
            "lat": 12.9352, "lng": 77.6245,
            "tags": ["event", "cleanup", "community", "environment"],
            "user_idx": 0,
        },
        {
            "title": "Water supply cut for 2 days in Gachibowli area",
            "content": "HMWSSB has announced water supply cut for the entire Gachibowli and Nanakramguda area from Monday 6AM. Residents please store water. Duration: 48 hours for pipeline maintenance work.",
            "post_type": PostType.CIVIC_ISSUE,
            "location": "Gachibowli",
            "lat": 17.4401, "lng": 78.3489,
            "tags": ["water", "HMWSSB", "maintenance", "alert"],
            "user_idx": 1,
        },
        {
            "title": "New metro station inauguration in Whitefield",
            "content": "The new Purple Line metro extension to Whitefield is set to be inaugurated next month. This will ease the traffic burden significantly on the Outer Ring Road. Great news for IT corridor commuters!",
            "post_type": PostType.GENERAL,
            "location": "Whitefield",
            "lat": 12.9698, "lng": 77.7499,
            "tags": ["metro", "transport", "infrastructure", "good-news"],
            "user_idx": 0,
        },
        {
            "title": "Bandra-Kurla Complex flooding during monsoon - who is responsible?",
            "content": "BKC flooded again for the third consecutive year. The storm drains haven't been cleared and the drainage system is completely inadequate. BMC must be held accountable. Crores spent on infrastructure but no results.",
            "post_type": PostType.DIGITAL_STRIKE,
            "location": "Bandra",
            "lat": 19.0596, "lng": 72.8295,
            "tags": ["flooding", "BMC", "monsoon", "drainage", "accountability"],
            "user_idx": 2,
        },
    ]

    posts = []
    for pd in posts_data:
        loc = location_map.get(pd["location"])
        user = users[pd["user_idx"]]
        post = Post(
            user_id=user.id,
            location_id=loc.id if loc else None,
            post_type=pd["post_type"],
            title=pd["title"],
            content=pd["content"],
            latitude=pd["lat"],
            longitude=pd["lng"],
            address=pd["location"],
            tags=pd["tags"],
            status=PostStatus.PUBLISHED,
            like_count=0,
            comment_count=0,
            view_count=0,
        )
        db.add(post)
        posts.append(post)

    db.commit()
    print(f"  ✓ Seeded {len(posts)} posts")
    return posts


def run():
    print("\n🌱 Seeding CivicSense database...\n")
    db: Session = SessionLocal()
    try:
        print("📍 Seeding locations...")
        location_map = seed_locations(db)

        print("👤 Seeding users...")
        users = seed_users(db, location_map)

        print("📝 Seeding posts...")
        seed_posts(db, users, location_map)

        print("\n✅ Seed complete!\n")
        print("  Login with: rahul@example.com / Password@123")
    except Exception as e:
        db.rollback()
        print(f"\n❌ Seed failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    run()
