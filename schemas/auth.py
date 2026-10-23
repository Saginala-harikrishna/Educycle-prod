
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
)


# ---------------------------------------------------------
# Registration
# ---------------------------------------------------------

class UserRegister(BaseModel):
    full_name: str = Field(
        min_length=2,
        max_length=150,
    )

    email: EmailStr

    # Required proof returned after successful registration OTP verification.
    email_verification_token: str = Field(
        min_length=1,
        max_length=2048,
    )

    password: str = Field(
        min_length=8,
        max_length=128,
    )

    college_id: UUID | None = None

    phone: str = Field(
        min_length=1,
        max_length=20,
    )

    telegram_username: str = Field(
        min_length=1,
        max_length=100,
    )

    telegram_user_id: str | None = Field(
        default=None,
        max_length=100,
    )

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError("Full name cannot be empty")

        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("phone", "telegram_username")
    @classmethod
    def normalize_required_contact_fields(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field is required")
        return value

    @field_validator("telegram_user_id")
    @classmethod
    def normalize_optional_telegram_user_id(cls, value: str | None) -> str | None:
        if value is not None:
            return value.strip() or None
        return None


# ---------------------------------------------------------
# Registration email OTP
# ---------------------------------------------------------

class EmailOTPRequest(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class EmailOTPVerifyRequest(BaseModel):
    email: EmailStr

    otp: str = Field(
        pattern=r"^\d{6}$",
    )

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class PasswordResetConfirmRequest(BaseModel):
    email: EmailStr
    otp: str = Field(pattern=r"^\d{6}$")
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


# ---------------------------------------------------------
# Login
# ---------------------------------------------------------

class UserLogin(BaseModel):
    email: EmailStr

    password: str = Field(
        min_length=8,
        max_length=128,
    )

    remember_me: bool = False

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


# ---------------------------------------------------------
# User response
# ---------------------------------------------------------

class UserResponse(BaseModel):
    id: UUID
    full_name: str
    email: EmailStr

    college_id: UUID | None = None
    phone: str | None = None
    telegram_username: str | None = None
    telegram_user_id: str | None = None

    role: str
    status: str

    model_config = ConfigDict(
        from_attributes=True,
    )


# ---------------------------------------------------------
# Current user profile
# ---------------------------------------------------------

class UserProfile(UserResponse):
    college_name: str | None = None


class TelegramUsernameUpdate(BaseModel):
    telegram_username: str = Field(
        min_length=1,
        max_length=100,
    )

    @field_validator("telegram_username")
    @classmethod
    def normalize_telegram_username(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Telegram username cannot be empty")
        return value


# ---------------------------------------------------------
# Login response
# ---------------------------------------------------------

class UserLoginResponse(BaseModel):
    message: str = "Login successful"
    user: UserResponse
