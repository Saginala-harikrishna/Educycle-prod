
import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from core.email import send_otp_email
from core.token import create_email_verification_token
from models.pending_email_verification import PendingEmailVerification
from models.users import User


OTP_TTL_MINUTES = 5
OTP_RESEND_COOLDOWN_SECONDS = 60
OTP_MAX_ATTEMPTS = 5


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _get_otp_secret() -> bytes:
    secret = os.getenv("EMAIL_OTP_SECRET")
    if not secret:
        raise RuntimeError("EMAIL_OTP_SECRET is not configured")
    return secret.encode("utf-8")


def _hash_otp(email: str, otp: str) -> str:
    message = f"{email}:{otp}".encode("utf-8")
    return hmac.new(
        _get_otp_secret(),
        message,
        hashlib.sha256,
    ).hexdigest()


async def issue_registration_otp(
    db: Session,
    email: str,
) -> None:
    email = email.strip().lower()

    # Do not issue a registration code for an existing account.
    existing_user = db.scalar(
        select(User).where(User.email == email)
    )
    if existing_user:
        raise ValueError(
            "An account with this email already exists"
        )

    now = _now()

    pending = db.scalar(
        select(PendingEmailVerification)
        .where(PendingEmailVerification.email == email)
        .with_for_update()
    )

    if pending and pending.created_at:
        created_at = _as_utc(pending.created_at)
        if now - created_at < timedelta(
            seconds=OTP_RESEND_COOLDOWN_SECONDS
        ):
            raise ValueError(
                "Please wait before requesting another verification code"
            )

    otp = f"{secrets.randbelow(1_000_000):06d}"

    if pending is None:
        pending = PendingEmailVerification(
            email=email,
            otp_hash=_hash_otp(email, otp),
            expires_at=now + timedelta(minutes=OTP_TTL_MINUTES),
            attempt_count=0,
        )
        db.add(pending)
    else:
        pending.otp_hash = _hash_otp(email, otp)
        pending.expires_at = now + timedelta(minutes=OTP_TTL_MINUTES)
        pending.attempt_count = 0
        pending.used_at = None

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise

    try:
        await send_otp_email(recipient=email, otp=otp)
    except Exception:
        # Invalidate the code if sending the email fails.
        db.rollback()

        failed_record = db.scalar(
            select(PendingEmailVerification).where(
                PendingEmailVerification.email == email
            )
        )

        if failed_record:
            failed_record.used_at = _now()
            db.commit()

        raise


def verify_registration_otp(
    db: Session,
    email: str,
    otp: str,
) -> str | None:
    email = email.strip().lower()

    pending = db.scalar(
        select(PendingEmailVerification)
        .where(
            PendingEmailVerification.email == email,
            PendingEmailVerification.used_at.is_(None),
        )
        .with_for_update()
    )

    if pending is None:
        return None

    now = _now()

    if (
        pending.attempt_count >= OTP_MAX_ATTEMPTS
        or _as_utc(pending.expires_at) <= now
    ):
        pending.used_at = now
        db.commit()
        return None

    expected_hash = _hash_otp(email, otp)

    if not hmac.compare_digest(
        pending.otp_hash,
        expected_hash,
    ):
        pending.attempt_count += 1

        if pending.attempt_count >= OTP_MAX_ATTEMPTS:
            pending.used_at = now

        db.commit()
        return None

    # Consume the OTP after successful verification.
    pending.used_at = now
    db.commit()

    # Return a short-lived registration proof, not an access token.
    return create_email_verification_token(email)
