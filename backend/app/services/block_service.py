"""Block/unblock users so unwanted chat messages can be stopped."""

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import BlockedUser, User
from app.schemas.message import BlockedUserOut
from app.services import presence_service


def get_block(db: Session, blocker_id: int, blocked_id: int) -> BlockedUser | None:
    return db.scalar(
        select(BlockedUser).where(
            BlockedUser.blocker_id == blocker_id,
            BlockedUser.blocked_id == blocked_id,
        )
    )


def is_blocked(db: Session, blocker_id: int, blocked_id: int) -> bool:
    return get_block(db, blocker_id, blocked_id) is not None


def block(db: Session, me: User, target_id: int) -> bool:
    if target_id == me.id:
        raise HTTPException(400, "O'zingizni bloklay olmaysiz")
    target = db.get(User, target_id)
    if not target:
        raise HTTPException(404, "Foydalanuvchi topilmadi")
    if get_block(db, me.id, target_id):
        return False  # idempotent
    db.add(BlockedUser(blocker_id=me.id, blocked_id=target_id))
    db.commit()
    return True


def unblock(db: Session, me: User, target_id: int) -> bool:
    existing = get_block(db, me.id, target_id)
    if not existing:
        return False  # idempotent
    db.delete(existing)
    db.commit()
    return True


def list_blocked(db: Session, me: User) -> list[BlockedUserOut]:
    rows = db.execute(
        select(BlockedUser, User)
        .join(User, User.id == BlockedUser.blocked_id)
        .where(BlockedUser.blocker_id == me.id)
        .order_by(BlockedUser.created_at.desc())
    ).all()
    out = []
    for record, target in rows:
        out.append(BlockedUserOut(
            id=target.id,
            username=target.username,
            full_name=target.full_name,
            avatar_url=target.avatar_url,
            is_online=presence_service.author_out(target).is_online,
            last_seen=presence_service.as_utc(target.last_seen),
            blocked_at=presence_service.as_utc(record.created_at),
        ))
    return out


def ensure_can_message(db: Session, sender_id: int, recipient_id: int) -> None:
    """Raise a clear error when either side has blocked the other."""
    if is_blocked(db, sender_id, recipient_id):
        raise HTTPException(403, "Siz bu foydalanuvchini bloklagansiz. Avval blokdan chiqaring.")
    if is_blocked(db, recipient_id, sender_id):
        raise HTTPException(403, "Bu foydalanuvchi sizni bloklagan. Xabar yubora olmaysiz.")
