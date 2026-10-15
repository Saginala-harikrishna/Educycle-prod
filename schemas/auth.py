from uuid import UUID

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    ConfigDict,
    field_validator,
)


class UserRegister(BaseModel):
    full_name: str = Field(
        min_length=2,
        max_length=150,
    )

    email: EmailStr

    password: str = Field(
        min_length=8,
        max_length=128,
    )

    college_id: UUID | None = None

    phone: str | None = Field(
        default=None,
        max_length=20,
    )

    telegram_username: str | None = Field(
        default=None,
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

    @field_validator(
        "phone",
        "telegram_username",
        "telegram_user_id",
    )
    @classmethod
    def normalize_optional_fields(
        cls,
        value: str | None,
    ) -> str | None:
        if value is not None:
            value = value.strip()
            return value or None

        return None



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

    model_config = ConfigDict(from_attributes=True)


class UserProfile(UserResponse):
    college_name: str | None = None



class UserLoginResponse(BaseModel):
    message: str = "Login successful"
    user: UserResponse

