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


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=30)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=120)


class LoginIn(BaseModel):
    # Accept either the email address or the username ("login").
    email: str = Field(min_length=1, max_length=254)
    password: str


class UserUpdateIn(BaseModel):
    full_name: str | None = Field(default=None, max_length=120)
    bio: str | None = Field(default=None, max_length=2000)


class UserProfileOut(BaseModel):
    user: UserOut
    books: list[BookOut]
    stats: dict
    following: bool = False
