"""
CivicSense - Authentication service.
"""
import random
import time
from datetime import datetime, timedelta
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.database import get_db
from app.models.models import User

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token", auto_error=False)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode["exp"] = expire
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def get_user_by_email(db: Session, email: str) -> Optional[User]:
    return db.query(User).filter(User.email == email).first()


def get_user_by_phone(db: Session, phone: str) -> Optional[User]:
    return db.query(User).filter(User.phone_number == phone).first()


def get_user_by_id(db: Session, user_id: str) -> Optional[User]:
    return db.query(User).filter(User.id == user_id).first()


def authenticate_user(db: Session, identifier: str, password: str) -> Optional[User]:
    user = get_user_by_email(db, identifier) or get_user_by_phone(db, identifier)
    if not user or not verify_password(password, user.password_hash):
        return None
    return user


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        raise credentials_exception
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = get_user_by_id(db, user_id)
    if user is None:
        raise credentials_exception
    return user


async def get_optional_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    if not token:
        return None
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            return None
        return get_user_by_id(db, user_id)
    except JWTError:
        return None


# ─── OTP ──────────────────────────────────────────────────────────────────────

# In-memory OTP store: phone -> (otp_code, expiry_timestamp)
# For production, swap this with Redis.
_otp_store: dict[str, tuple[str, float]] = {}


def generate_otp() -> str:
    return ''.join(random.choices('0123456789', k=6))


def store_otp(phone: str, otp: str, ttl: int = 600) -> None:
    _otp_store[phone] = (otp, time.time() + ttl)


def verify_and_consume_otp(phone: str, otp: str) -> bool:
    """Returns True and removes OTP if valid; False otherwise."""
    entry = _otp_store.get(phone)
    if not entry:
        return False
    stored_otp, expiry = entry
    if time.time() > expiry:
        _otp_store.pop(phone, None)
        return False
    if stored_otp == otp:
        _otp_store.pop(phone, None)
        return True
    return False


# ─── Google OAuth ─────────────────────────────────────────────────────────────

def verify_google_token(id_token: str, client_id: str) -> dict:
    """
    Verify a Google ID token and return the user info payload.
    Raises ValueError on invalid/expired token.
    """
    from google.oauth2 import id_token as google_id_token
    from google.auth.transport import requests as google_requests
    info = google_id_token.verify_oauth2_token(
        id_token, google_requests.Request(), client_id
    )
    return {
        "email":     info.get("email", ""),
        "name":      info.get("name", ""),
        "picture":   info.get("picture", ""),
        "google_id": info.get("sub", ""),
    }
