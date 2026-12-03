from fastapi import HTTPException, Response, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import User
from app.schemas.user import RegisterIn
from app.utils.security import create_access_token, hash_password, verify_password
from app.utils.validators import valid_email, valid_username

COOKIE_NAME = "bookverse_session"


def create_user(db: Session, data: RegisterIn) -> User:
    if not valid_username(data.username):
        raise HTTPException(400, "Foydalanuvchi nomi 3-30 ta harf, raqam yoki _ bo'lishi kerak")
    if not valid_email(data.email):
        raise HTTPException(400, "Email manzili noto'g'ri")

    email = data.email.lower().strip()
    username = data.username.strip()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(400, "Bu email bilan foydalanuvchi allaqachon bor")
    if db.scalar(select(User).where(User.username == username)):
        raise HTTPException(400, "Bu foydalanuvchi nomi band")

    user = User(
        username=username,
        email=email,
        hashed_password=hash_password(data.password),
        full_name=data.full_name or username,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, login: str, password: str) -> User:
    """Log in with either the email address or the username."""
    value = login.strip()
    user = db.scalar(
        select(User).where(or_(User.email == value.lower(), User.username == value))
    )
    if not user or not user.is_active or not verify_password(password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email/foydalanuvchi nomi yoki parol noto'g'ri",
        )
    return user


def find_user_by_login(db: Session, login: str) -> User | None:
    """Find an account by email address or username (case-insensitive email)."""
    value = (login or "").strip()
    if not value:
        return None
    return db.scalar(
        select(User).where(or_(User.email == value.lower(), User.username == value))
    )


def set_session_cookie(response: Response, user: User) -> None:
    token = create_access_token({"sub": str(user.id), "username": user.username})
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.COOKIE_SECURE,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/")
