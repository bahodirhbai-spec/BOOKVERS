from fastapi import WebSocket
from sqlalchemy.orm import Session

from app.models import Notification

from app.services.connection_manager import manager  # noqa: F401 (shared manager)


def notify(db: Session, user_id: int, type_: str, title: str, text: str,
           link: str | None = None) -> Notification:
    notification = Notification(
        user_id=user_id, type=type_, title=title, text=text, link=link
    )
    db.add(notification)
    db.commit()
    return notification


async def push(user_id: int, payload: dict) -> None:
    """Best-effort realtime delivery; offline users get it in /notifications."""
    await manager.send_to_user(user_id, {"type": "notification", **payload})
