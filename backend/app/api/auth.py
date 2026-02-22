"""
CivicSense - Authentication API endpoints.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import User
from app.core.config import settings
from app.schemas.schemas import (
    UserRegister, UserLogin, Token, UserResponse, UpdateLocationRequest,
    OTPSendRequest, OTPVerifyRequest, GoogleLoginRequest,
)
from app.services.auth_service import (
    hash_password, authenticate_user, create_access_token,
    get_current_user, get_user_by_email, get_user_by_phone,
    generate_otp, store_otp, verify_and_consume_otp, verify_google_token,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
async def register(data: UserRegister, db: Session = Depends(get_db)):
    # Check duplicate email/phone
    if data.email and get_user_by_email(db, data.email):
        raise HTTPException(status_code=400, detail="Email already registered")
    if data.phone_number and get_user_by_phone(db, data.phone_number):
        raise HTTPException(status_code=400, detail="Phone number already registered")

    user = User(
        email=data.email,
        phone_number=data.phone_number,
        password_hash=hash_password(data.password),
        display_name=data.display_name,
        home_location_id=data.home_location_id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": str(user.id)})
    return Token(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=Token)
async def login(data: UserLogin, db: Session = Depends(get_db)):
    user = authenticate_user(db, data.identifier, data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")

    token = create_access_token({"sub": str(user.id)})
    return Token(access_token=token, user=UserResponse.model_validate(user))


@router.post("/token")
async def token_endpoint(
    form: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    user = authenticate_user(db, form.username, form.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token({"sub": str(user.id)})
    return {"access_token": token, "token_type": "bearer"}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/me/location")
async def update_location(
    data: UpdateLocationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.current_lat = data.latitude
    current_user.current_lng = data.longitude
    db.commit()
    return {"status": "updated"}


# ─── Phone OTP ────────────────────────────────────────────────────────────────

@router.post("/otp/send")
async def send_otp(data: OTPSendRequest):
    """Generate and send a 6-digit OTP to the given phone number."""
    otp = generate_otp()
    store_otp(data.phone, otp, ttl=settings.OTP_EXPIRY_SECONDS)

    if settings.DEV_OTP_BYPASS:
        # Return OTP in response during development (never do this in production)
        return {"message": "OTP sent (dev mode)", "dev_otp": otp}

    # Production: send via SMS provider
    # e.g. send_twilio_sms(data.phone, f"Your CivicSense OTP is {otp}. Valid for 10 minutes.")
    return {"message": "OTP sent"}


@router.post("/otp/verify", response_model=Token)
async def verify_otp(data: OTPVerifyRequest, db: Session = Depends(get_db)):
    """Verify the OTP and return a JWT. Creates the user if they don't exist yet."""
    if not verify_and_consume_otp(data.phone, data.otp):
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")

    user = get_user_by_phone(db, data.phone)
    if not user:
        # Auto-register: use provided name or last-4 digits as default display name
        display = data.display_name or f"User {data.phone[-4:]}"
        user = User(
            phone_number=data.phone,
            display_name=display,
            is_verified=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    token = create_access_token({"sub": str(user.id)})
    return Token(access_token=token, user=UserResponse.model_validate(user))


# ─── Google OAuth ─────────────────────────────────────────────────────────────

@router.post("/google", response_model=Token)
async def google_login(data: GoogleLoginRequest, db: Session = Depends(get_db)):
    """Verify a Google ID token and return a JWT. Creates the user if new."""
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=400, detail="Google OAuth is not configured on this server")

    try:
        info = verify_google_token(data.id_token, settings.GOOGLE_CLIENT_ID)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid Google token")

    # Find existing user by google_id, then fall back to email
    user = (
        db.query(User).filter(User.google_id == info["google_id"]).first()
        or (db.query(User).filter(User.email == info["email"]).first() if info["email"] else None)
    )

    if user:
        # Link google_id if not already linked
        if not user.google_id:
            user.google_id = info["google_id"]
            db.commit()
    else:
        user = User(
            email=info["email"] or None,
            google_id=info["google_id"],
            display_name=info["name"] or (info["email"].split("@")[0] if info["email"] else "User"),
            avatar_url=info["picture"] or None,
            is_verified=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    token = create_access_token({"sub": str(user.id)})
    return Token(access_token=token, user=UserResponse.model_validate(user))
