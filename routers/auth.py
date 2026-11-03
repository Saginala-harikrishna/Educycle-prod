
import os
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from core.dependencies import get_current_user
from core.email import send_welcome_email
from core.logging_config import timed_stage
from core.token import ALGORITHM, SECRET_KEY, create_access_token
from core.security import hash_password
from db.dependencies import get_db
from models.college import College
from models.users import User
from schemas.auth import (
    EmailOTPRequest as RegistrationOTPRequest,
    EmailOTPVerifyRequest as RegistrationOTPVerifyRequest,
    PasswordResetConfirmRequest,
    UserLogin,
    UserLoginResponse,
    UserProfile,
    UserRegister,
    UserResponse,
    TelegramUsernameUpdate,
)
from services.auth_services import authenticate_user
from services.pending_email_otp import (
    issue_registration_otp,
    verify_registration_otp,
)
from services.password_reset import issue_password_reset_otp, reset_password
from services.rate_limiter import enforce_rate_limits


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


def _auth_cookie_options(request: Request) -> dict[str, object]:
    secure_setting = os.getenv("COOKIE_SECURE")
    secure = (
        secure_setting.lower() == "true"
        if secure_setting is not None
        else request.url.scheme == "https"
    )
    return {
        "httponly": True,
        "secure": secure,
        "samesite": "none" if secure else "lax",
        "path": "/",
    }


# ---------------------------------------------------------
# Registration
# ---------------------------------------------------------

@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    data: UserRegister,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    # Validate the signed registration proof.
    try:
        payload = jwt.decode(
            data.email_verification_token,
            SECRET_KEY,
            algorithms=[ALGORITHM],
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired email verification proof",
        ) from exc

    if payload.get("type") != "email_verification":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email verification proof",
        )

    verified_email = payload.get("sub")
    if (
        not isinstance(verified_email, str)
        or verified_email.strip().lower()
        != str(data.email).strip().lower()
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verified email does not match registration email",
        )

    # Prevent duplicate accounts.
    existing_user = db.scalar(
        select(User).where(User.email == str(data.email))
    )
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    # Validate the selected college.
    if (
        data.college_id is not None
        and db.get(College, data.college_id) is None
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="College not found",
        )

    # Create the account as verified in the initial transaction.
    user = User(
        full_name=data.full_name,
        email=str(data.email).strip().lower(),
        password_hash=hash_password(data.password),
        college_id=data.college_id,
        phone=data.phone,
        telegram_username=data.telegram_username,
        telegram_user_id=data.telegram_user_id,
        email_verified=True,
        email_verified_at=datetime.now(timezone.utc),
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered or registration conflicts with existing data",
        ) from exc

    background_tasks.add_task(
        send_welcome_email,
        recipient=user.email,
        name=user.full_name,
    )

    return user


# ---------------------------------------------------------
# Registration email OTP: no login required
# ---------------------------------------------------------

@router.post("/register/send-otp")
async def send_registration_otp(
    data: RegistrationOTPRequest,
    db: Session = Depends(get_db),
):
    enforce_rate_limits(
        db,
        "register-otp-issue",
        (str(data.email), 3, 3600),
    )
    try:
        await issue_registration_otp(db, str(data.email))
    except ValueError as exc:
        message = str(exc)
        error_status = (
            status.HTTP_409_CONFLICT
            if "already exists" in message
            else status.HTTP_429_TOO_MANY_REQUESTS
        )
        raise HTTPException(
            status_code=error_status,
            detail=message,
        ) from exc
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to send verification code. Please try again later.",
        ) from None

    return {
        "message": "Verification code sent.",
        "expires_in_seconds": 300,
    }


@router.post("/register/verify-otp")
def verify_registration_otp_endpoint(
    data: RegistrationOTPVerifyRequest,
    db: Session = Depends(get_db),
):
    enforce_rate_limits(
        db,
        "register-otp-verify",
        (str(data.email), 8, 300),
    )
    token = verify_registration_otp(
        db,
        str(data.email),
        data.otp,
    )

    if token is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid, expired, or exhausted verification code.",
        )

    return {
        "message": "Email verified successfully.",
        "email_verification_token": token,
        "expires_in_seconds": 900,
    }


@router.post("/password-reset/send-otp")
async def send_password_reset_otp_endpoint(
    data: RegistrationOTPRequest,
    db: Session = Depends(get_db),
):
    enforce_rate_limits(
        db,
        "password-reset-issue",
        (str(data.email), 3, 3600),
    )
    await issue_password_reset_otp(db, str(data.email))
    return {
        "message": "If an active account uses that email, a reset code has been sent.",
        "expires_in_seconds": 300,
    }


@router.post("/password-reset/confirm")
def confirm_password_reset_endpoint(
    data: PasswordResetConfirmRequest,
    db: Session = Depends(get_db),
):
    enforce_rate_limits(
        db,
        "password-reset-confirm",
        (str(data.email), 8, 300),
    )
    if not reset_password(
        db,
        str(data.email),
        data.otp,
        data.new_password,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid, expired, or exhausted password reset code.",
        )

    return {
        "message": "Password reset successfully. Please sign in with your new password."
    }


# ---------------------------------------------------------
# Login
# ---------------------------------------------------------

@router.post(
    "/login",
    response_model=UserLoginResponse,
)
def login(
    data: UserLogin,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    with timed_stage("login.rate_limit"):
        enforce_rate_limits(
            db,
            "login",
            (str(data.email), 10, 300),
        )
    with timed_stage("login.authentication"):
        user = authenticate_user(db, data)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password, or account is inactive",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token_lifetime = (
        timedelta(days=30)
        if data.remember_me
        else timedelta(hours=8)
    )

    with timed_stage("login.jwt_create"):
        access_token = create_access_token(
            user_id=str(user.id),
            expires_delta=token_lifetime,
            token_version=user.token_version,
        )

    with timed_stage("login.cookie_response"):
        cookie_options = {
            "key": "educycle_access_token",
            "value": access_token,
            **_auth_cookie_options(request),
        }

        if data.remember_me:
            cookie_options["max_age"] = 30 * 24 * 60 * 60

        response.set_cookie(**cookie_options)

    with timed_stage("login.response_model"):
        return UserLoginResponse(
            message="Login successful",
            user=user,
        )


# ---------------------------------------------------------
# Current user
# ---------------------------------------------------------

@router.get(
    "/me",
    response_model=UserProfile,
)
def get_me(
    current_user: UserProfile = Depends(get_current_user),
):
    return current_user


@router.patch(
    "/me",
    response_model=UserProfile,
)
def update_me_telegram_username(
    data: TelegramUsernameUpdate,
    current_user: UserProfile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = db.get(User, current_user.id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User no longer exists",
        )

    user.telegram_username = data.telegram_username
    db.commit()
    db.refresh(user)

    return current_user.model_copy(
        update={"telegram_username": user.telegram_username}
    )


# ---------------------------------------------------------
# Logout
# ---------------------------------------------------------

@router.post("/logout")
def logout(request: Request, response: Response):
    response.delete_cookie(
        key="educycle_access_token",
        **_auth_cookie_options(request),
    )

    return {"message": "Logged out successfully"}
