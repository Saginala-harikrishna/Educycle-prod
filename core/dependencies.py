
from uuid import UUID

import jwt
from jwt.exceptions import InvalidTokenError
from fastapi import Cookie, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.token import SECRET_KEY, ALGORITHM
from db.dependencies import get_db
from models.college import College
from models.users import User
from schemas.auth import UserProfile


bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
    cookie_token: str | None = Cookie(
        default=None,
        alias="educycle_access_token",
    ),
    db: Session = Depends(get_db),
) -> UserProfile:
    # Prefer an explicitly provided Bearer token for compatibility.
    # Otherwise, use the HttpOnly authentication cookie.
    token = (
        credentials.credentials
        if credentials is not None
        else cookie_token
    )

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Verify the JWT signature, expiry, and required claims.
    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM],
            options={
                "require": ["sub", "exp", "iat", "type", "ver"],
            },
        )

        if payload.get("type") != "access":
            raise InvalidTokenError("Invalid token type")

        user_id = UUID(payload["sub"])

    except (InvalidTokenError, ValueError, TypeError, KeyError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token",
            headers={"WWW-Authenticate": "Bearer"},
        ) from None

    # Load the user and their college name.
    statement = (
        select(User, College.name.label("college_name"))
        .outerjoin(College, User.college_id == College.id)
        .where(User.id == user_id)
    )
    result = db.execute(statement).one_or_none()

    if result is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User no longer exists",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user, college_name = result

    if payload.get("ver") != user.token_version:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Reject suspended or deactivated accounts.
    if user.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not active",
        )

    profile = UserProfile.model_validate(user)
    return profile.model_copy(update={"college_name": college_name})
