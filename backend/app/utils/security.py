from datetime import datetime, timedelta, timezone
from hashlib import sha256
from typing import Any

import jwt
from pwdlib import PasswordHash

from app.config import settings

password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return password_hash.verify(plain_password, hashed_password)
    except Exception:
        return False


def create_access_token(data: dict[str, Any], expires_delta: timedelta | None = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire, "iat": datetime.now(timezone.utc)})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any] | None:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except jwt.PyJWTError:
        return None


def password_fingerprint(hashed_password: str) -> str:
    """Short fingerprint of the current password hash.

    Embedding it in a reset token makes the token single-use even though JWT is
    stateless: after the password changes the fingerprint no longer matches.
    """
    return sha256(hashed_password.encode("utf-8")).hexdigest()[:16]


def create_reset_token(user_id: int, username: str, hashed_password: str) -> str:
    return create_access_token(
        {
            "sub": str(user_id),
            "username": username,
            "purpose": "password_reset",
            "pv": password_fingerprint(hashed_password),
        },
        timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES),
    )


def decode_reset_token(token: str) -> dict[str, Any] | None:
    payload = decode_access_token(token)
    if not payload or payload.get("purpose") != "password_reset":
        return None
    return payload
