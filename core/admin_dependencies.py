
from fastapi import Depends, HTTPException, status

from core.dependencies import get_current_user
from schemas.auth import UserProfile


def require_admin(
    current_user: UserProfile = Depends(get_current_user),
) -> UserProfile:
    """Allow only active administrator accounts."""

    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required",
        )

    if current_user.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator account is not active",
        )

    return current_user
