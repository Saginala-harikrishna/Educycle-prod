
import os
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from models.users import User
from schemas.auth import (
    UserRegister,
    UserLogin,
    UserProfile,
    UserResponse,
    UserLoginResponse,
)
from services.auth_services import (
    register_user,
    authenticate_user,
)
from db.dependencies import get_db
from core.token import create_access_token
from core.dependencies import get_current_user


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    data: UserRegister,
    db: Session = Depends(get_db),
):
    try:
        user = register_user(db, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc

    return user


@router.post(
    "/login",
    response_model=UserLoginResponse,
)
def login(
    data: UserLogin,
    response: Response,
    db: Session = Depends(get_db),
):
    user = authenticate_user(db, data)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password, or account is inactive",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Remember me: 30 days.
    # Regular login: 8-hour token, held in a browser-session cookie.
    token_lifetime = (
        timedelta(days=30)
        if data.remember_me
        else timedelta(hours=8)
    )

    access_token = create_access_token(
        user_id=str(user.id),
        expires_delta=token_lifetime,
    )

    cookie_options = {
        "key": "educycle_access_token",
        "value": access_token,
        "httponly": True,
        "secure": (
            os.getenv("COOKIE_SECURE", "true").lower() != "false"
        ),
        "samesite": "none",  # must be 'none' for cross-site (Vercel → GCP)
        "path": "/",
    }

    # A persistent cookie is created only when Remember me is checked.
    if data.remember_me:
        cookie_options["max_age"] = 30 * 24 * 60 * 60

    response.set_cookie(**cookie_options)

    return UserLoginResponse(
        message="Login successful",
        user=user,
    )


@router.get(
    "/me",
    response_model=UserProfile,
)
def get_me(
    current_user: UserProfile = Depends(get_current_user),
):
    return current_user


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(
        key="educycle_access_token",
        path="/",
        httponly=True,
        secure=os.getenv("COOKIE_SECURE", "true").lower() != "false",
        samesite="none",  # must match the flags used when setting the cookie
    )
    return {"message": "Logged out successfully"}
