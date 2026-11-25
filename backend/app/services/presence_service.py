"""Presence helpers: online state via live sockets and exact last-seen time."""

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models import User
from app.schemas.author import AuthorOut
from app.services.connection_manager import manager

# Avoid a database write on every single HTTP request.
TOUCH_INTERVAL_SECONDS = 30


def as_utc(value: datetime | None) -> datetime | None:
    """SQLite returns naive datetimes; normalize before comparing."""
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def author_out(user: User) -> AuthorOut:
    """Author payload enriched with chat presence for conversation/message lists."""
    return AuthorOut(
        id=user.id,
        username=user.username,
        full_name=user.full_name,
        avatar_url=user.avatar_url,
        is_online=manager.is_online(user.id),
        last_seen=as_utc(user.last_seen),
    )


def touch(db: Session, user: User) -> None:
    """Update last_seen on real activity, throttled to limit writes."""
    now = datetime.now(timezone.utc)
    previous = as_utc(user.last_seen)
    if previous and (now - previous).total_seconds() < TOUCH_INTERVAL_SECONDS:
        return
    user.last_seen = now
    db.add(user)
    db.commit()


def mark_offline(db: Session, user: User) -> datetime:
    """Stamp the moment the last socket closed and return it for broadcasting."""
    now = datetime.now(timezone.utc)
    user.last_seen = now
    db.add(user)
    db.commit()
    return now


async def announce(user_id: int, is_online: bool, last_seen: datetime | None) -> None:
    # The user themselves already knows their own state; skip their sockets so
    # the event stream stays clean (connected/pong/etc.).
    await manager.broadcast_all({
        "type": "presence",
        "user_id": user_id,
        "is_online": is_online,
        "last_seen": last_seen.isoformat() if last_seen else None,
    }, exclude_user_id=user_id)
