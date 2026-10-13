from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from core.security import hash_password, verify_password
from models.users import User
from models.college import College
from schemas.auth import UserLogin, UserRegister


def register_user(db: Session, data: UserRegister) -> User:
    # 1. Check if user already exists
    statement = select(User).where(User.email == data.email)
    existing_user = db.scalar(statement)
    if existing_user:
        raise ValueError("User with this email already exists")

    if data.college_id is not None and db.get(College, data.college_id) is None:
        raise ValueError("College not found")

    # 2. Instantiate new user with hashed password
    new_user = User(
        full_name=data.full_name,
        email=str(data.email),
        password_hash=hash_password(data.password),
        college_id=data.college_id,
        phone=data.phone,
        telegram_username=data.telegram_username,
        telegram_user_id=data.telegram_user_id,
    )

    # 3. Persist to database
    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
    except IntegrityError:
        db.rollback()
        raise ValueError("Email is already registered")

    return new_user


def authenticate_user(
    db: Session,
    data: UserLogin,
) -> User | None:
    statement = select(User).where(
        User.email == str(data.email)
    )
    user = db.scalar(statement)

    if not user:
        return None

    if not verify_password(
        data.password,
        user.password_hash,
    ):
        return None

    # Reject suspended or deactivated accounts.
    if user.status != "active":
        return None

    return user
