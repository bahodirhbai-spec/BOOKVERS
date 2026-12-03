from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile
from fastapi import File as UploadFileParam
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import User
from app.schemas.common import MessageResponse
from app.schemas.user import (
    ForgotPasswordIn,
    ForgotPasswordOut,
    LoginIn,
    RegisterIn,
    ResetPasswordIn,
    UserOut,
)
from app.services import auth_service, email_service, file_service
from app.routes.deps import get_current_user
from app.utils.security import (
    create_reset_token,
    decode_reset_token,
    hash_password,
    password_fingerprint,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserOut)
def register(data: RegisterIn, response: Response, db: Session = Depends(get_db)):
    user = auth_service.create_user(db, data)
    auth_service.set_session_cookie(response, user)
    return user


@router.post("/login", response_model=UserOut)
def login(data: LoginIn, response: Response, db: Session = Depends(get_db)):
    user = auth_service.authenticate_user(db, data.email, data.password)
    auth_service.set_session_cookie(response, user)
    return user


@router.post("/logout", response_model=MessageResponse)
def logout(response: Response):
    auth_service.clear_session_cookie(response)
    return {"message": "Chiqish bajarildi"}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.post("/forgot-password", response_model=ForgotPasswordOut)
def forgot_password(data: ForgotPasswordIn, db: Session = Depends(get_db)):
    """Request a password reset link.

    When SMTP is configured the link is emailed. On self-hosted installs with no
    mail server the link is returned to the page (RESET_LINK_FALLBACK) so the
    recovery flow still works instead of being a dead end.
    """
    user = auth_service.find_user_by_login(db, data.login)
    reset_url = None
    if user and user.is_active:
        token = create_reset_token(user.id, user.username, user.hashed_password)
        reset_url = f"{settings.BASE_URL.rstrip('/')}/reset-password.html?token={token}"

    if email_service.is_configured():
        if reset_url:
            email_service.send_password_reset(
                user.email, reset_url, user.full_name or user.username
            )
        return {
            "message": (
                "Agar bunday hisob mavjud bo'lsa, parolni tiklash havolasi "
                "emailingizga yuborildi. Pochta qutisini (spam ham) tekshiring."
            )
        }

    if reset_url and settings.RESET_LINK_FALLBACK:
        return {
            "message": (
                "Email xizmati hozircha sozlanmagan, shuning uchun tiklash "
                "havolasi shu yerda ko'rsatildi. Havola "
                f"{settings.PASSWORD_RESET_EXPIRE_MINUTES} daqiqa amal qiladi."
            ),
            "reset_url": reset_url,
        }

    return {
        "message": (
            "Parolni tiklash uchun email xizmati hozircha sozlanmagan. "
            f"Iltimos, administrator bilan bog'laning: {settings.SUPPORT_EMAIL}"
        )
    }


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(data: ResetPasswordIn, db: Session = Depends(get_db)):
    payload = decode_reset_token(data.token)
    if not payload or not payload.get("sub"):
        raise HTTPException(400, "Tiklash havolasi yaroqsiz yoki muddati o'tgan")

    try:
        user = db.get(User, int(payload["sub"]))
    except (TypeError, ValueError):
        user = None

    valid_fingerprint = bool(
        user and payload.get("pv") == password_fingerprint(user.hashed_password)
    )
    if not user or not user.is_active or not valid_fingerprint:
        raise HTTPException(400, "Tiklash havolasi yaroqsiz yoki muddati o'tgan")

    if verify_password(data.password, user.hashed_password):
        raise HTTPException(400, "Yangi parol eskisidan farq qilishi kerak")

    user.hashed_password = hash_password(data.password)
    db.commit()
    return {"message": "Parolingiz yangilandi. Endi yangi parol bilan kiring."}


@router.post("/avatar", response_model=UserOut)
def upload_avatar(
    file: UploadFile = UploadFileParam(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    saved = file_service.save_avatar(file, "avatars")
    if user.avatar_url:
        file_service.remove_file(user.avatar_url)
    user.avatar_url = saved["url"]
    db.commit()
    db.refresh(user)
    return user
