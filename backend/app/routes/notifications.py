from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Notification, User
from app.routes.deps import get_current_user
from app.schemas.common import MessageResponse
from app.schemas.message import NotificationOut

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationOut])
def notifications(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return db.scalars(
        select(Notification).where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc()).limit(100)
    ).all()


@router.post("/read", response_model=MessageResponse)
def read_all(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    for notification in db.scalars(
        select(Notification).where(Notification.user_id == user.id, Notification.is_read.is_(False))
    ).all():
        notification.is_read = True
    db.commit()
    return {"message": "Bildirishnomalar o'qildi"}
