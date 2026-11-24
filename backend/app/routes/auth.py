from fastapi import APIRouter, Depends, Response, UploadFile
from fastapi import File as UploadFileParam
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.schemas.common import MessageResponse
from app.schemas.user import LoginIn, RegisterIn, UserOut
from app.services import auth_service, file_service
from app.routes.deps import get_current_user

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
