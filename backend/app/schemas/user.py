from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.schemas.author import AuthorOut  # noqa: F401 (re-exported)
from app.schemas.book import BookOut


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: str
    full_name: str | None = None
    bio: str | None = None
    avatar_url: str | None = None
    is_admin: bool = False
    created_at: datetime


class PublicUserOut(BaseModel):
    """Public profile data. Deliberately omits the private email address."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    full_name: str | None = None
    bio: str | None = None
    avatar_url: str | None = None
    is_admin: bool = False
    created_at: datetime


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=30)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=120)


class LoginIn(BaseModel):
    # Accept either the email address or the username ("login").
    email: str = Field(min_length=1, max_length=254)
    password: str


class ForgotPasswordIn(BaseModel):
    # Email address or username of the account.
    login: str = Field(min_length=1, max_length=254)


class ForgotPasswordOut(BaseModel):
    message: str
    # Present only when email delivery is unavailable and the fallback is on.
    reset_url: str | None = None


class ResetPasswordIn(BaseModel):
    token: str = Field(min_length=10)
    password: str = Field(min_length=8, max_length=128)


class UserUpdateIn(BaseModel):
    full_name: str | None = Field(default=None, max_length=120)
    bio: str | None = Field(default=None, max_length=2000)


class UserProfileOut(BaseModel):
    user: PublicUserOut
    books: list[BookOut]
    stats: dict
    following: bool = False
