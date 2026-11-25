from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.services.auth_service import COOKIE_NAME
from app.services import presence_service
from app.utils.security import decode_access_token

bearer = HTTPBearer(auto_error=False)


def _user_from_token(token: str | None, db: Session) -> User | None:
    if not token:
        return None
    payload = decode_access_token(token)
    if not payload or not payload.get("sub"):
        return None
    try:
        user = db.get(User, int(payload["sub"]))
    except (TypeError, ValueError):
        return None
    if not user or not user.is_active:
        return None
    return user


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> User:
    token = request.cookies.get(COOKIE_NAME) or (credentials.credentials if credentials else None)
    user = _user_from_token(token, db)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Avtorizatsiya talab qilinadi")
    # Real activity updates the exact "last seen" timestamp (throttled in the service).
    presence_service.touch(db, user)
    return user


def optional_user(
    request: Request,
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> User | None:
    token = request.cookies.get(COOKIE_NAME) or (credentials.credentials if credentials else None)
    user = _user_from_token(token, db)
    if user:
        presence_service.touch(db, user)
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if not user.is_admin:
        raise HTTPException(403, "Faqat administrator uchun")
    return user
