from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.orm import Session

from app.models import Conversation, Message, User
from app.schemas.message import ConversationOut, MessageOut
from app.services import block_service, notification_service, presence_service
from app.services.connection_manager import manager


def other_participant(conversation: Conversation, user: User) -> User:
    return conversation.participant2 if conversation.participant1_id == user.id else conversation.participant1


def hidden_for(conversation: Conversation, user_id: int) -> bool:
    if conversation.participant1_id == user_id:
        return bool(conversation.hidden_for_participant1)
    if conversation.participant2_id == user_id:
        return bool(conversation.hidden_for_participant2)
    return False


def unread_count(db: Session, conversation_id: int, user_id: int) -> int:
    return db.scalar(
        select(func.count(Message.id)).where(
            Message.conversation_id == conversation_id,
            Message.sender_id != user_id,
            Message.is_read.is_(False),
        )
    ) or 0


def conversation_to_out(db: Session, conversation: Conversation, user: User) -> ConversationOut:
    other = other_participant(conversation, user)
    last = db.scalar(
        select(Message).where(Message.conversation_id == conversation.id)
        .order_by(Message.created_at.desc()).limit(1)
    )
    return ConversationOut(
        id=conversation.id,
        book={
            "id": conversation.book.id,
            "title": conversation.book.title,
            "slug": conversation.book.slug,
            "cover_url": conversation.book.cover_url,
        },
        other_user=presence_service.author_out(other),
        last_message=(last.text[:120] if last else ""),
        unread_count=unread_count(db, conversation.id, user.id),
        updated_at=conversation.updated_at,
        blocked_by_me=block_service.is_blocked(db, user.id, other.id),
        blocked_by_other=block_service.is_blocked(db, other.id, user.id),
    )


def message_to_out(message: Message) -> MessageOut:
    return MessageOut(
        id=message.id,
        conversation_id=message.conversation_id,
        sender_id=message.sender_id,
        text=message.text,
        is_read=message.is_read,
        read_at=presence_service.as_utc(message.read_at),
        created_at=message.created_at,
        sender=presence_service.author_out(message.sender),
    )


def get_conversation(db: Session, conversation_id: int, user: User) -> Conversation:
    conversation = db.scalar(
        select(Conversation).where(
            Conversation.id == conversation_id,
            or_(Conversation.participant1_id == user.id, Conversation.participant2_id == user.id),
        )
    )
    if not conversation or hidden_for(conversation, user.id):
        raise HTTPException(404, "Suhbat topilmadi yoki o'chirilgan")
    return conversation


def get_or_create_conversation(db: Session, book_id: int, user: User) -> Conversation:
    from app.models import Book

    book = db.scalar(select(Book).where(Book.id == book_id))
    if not book:
        raise HTTPException(404, "Kitob topilmadi")
    if book.owner_id == user.id:
        raise HTTPException(400, "O'z kitobingiz muallifi bilan suhbat ochib bo'lmaydi")
    block_service.ensure_can_message(db, user.id, book.owner_id)

    first, second = sorted((user.id, book.owner_id))
    conversation = db.scalar(
        select(Conversation).where(
            Conversation.book_id == book_id,
            Conversation.participant1_id == first,
            Conversation.participant2_id == second,
        )
    )
    if not conversation:
        conversation = Conversation(
            book_id=book_id, participant1_id=first, participant2_id=second
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
    elif conversation.hidden_for_participant1 or conversation.hidden_for_participant2:
        # Starting a chat again reopens it for both sides.
        conversation.hidden_for_participant1 = False
        conversation.hidden_for_participant2 = False
        db.commit()
    return conversation


async def create_message(db: Session, conversation: Conversation, user: User,
                         text: str) -> MessageOut:
    text = text.strip()
    if not text:
        raise HTTPException(400, "Xabar bo'sh bo'lishi mumkin emas")

    recipient = other_participant(conversation, user)
    block_service.ensure_can_message(db, user.id, recipient.id)

    message = Message(conversation_id=conversation.id, sender_id=user.id, text=text)
    db.add(message)
    # Any new message reopens a chat that either side had deleted.
    conversation.hidden_for_participant1 = False
    conversation.hidden_for_participant2 = False
    # Incoming messages stay unread until the recipient explicitly opens the chat.
    conversation.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(message)

    notification_service.notify(
        db, recipient.id, "message", "Yangi xabar",
        f"{user.full_name or user.username}: {text[:80]}",
        f"/chat.html?c={conversation.id}",
    )
    payload = {
        "type": "message",
        "conversation_id": conversation.id,
        "message": message_to_out(message).model_dump(mode="json"),
    }
    await manager.broadcast([user.id, recipient.id], payload)
    await notification_service.push(recipient.id, {
        "title": "Yangi xabar", "text": text[:80], "link": f"/chat.html?c={conversation.id}"
    })
    return message_to_out(message)


async def mark_read(db: Session, conversation: Conversation, user: User) -> dict:
    """Mark incoming messages read and notify their sender(s) in real time."""
    now = datetime.now(timezone.utc)
    incoming = db.scalars(
        select(Message).where(
            Message.conversation_id == conversation.id,
            Message.sender_id != user.id,
            Message.is_read.is_(False),
        )
    ).all()
    ids = [m.id for m in incoming]
    senders = sorted({m.sender_id for m in incoming})
    if ids:
        db.execute(
            update(Message)
            .where(Message.id.in_(ids))
            .values(is_read=True, read_at=now)
        )
        db.commit()
    return {"message_ids": ids, "sender_ids": senders, "read_at": now}


def delete_conversation(db: Session, conversation: Conversation, user: User) -> None:
    """Hide the chat for the current user only; the other side keeps it."""
    if conversation.participant1_id == user.id:
        conversation.hidden_for_participant1 = True
    else:
        conversation.hidden_for_participant2 = True
    db.commit()


def list_conversations(db: Session, user: User) -> list[ConversationOut]:
    conversations = db.scalars(
        select(Conversation)
        .where(
            or_(Conversation.participant1_id == user.id, Conversation.participant2_id == user.id),
            or_(
                and_(Conversation.participant1_id == user.id,
                     Conversation.hidden_for_participant1.is_(False)),
                and_(Conversation.participant2_id == user.id,
                     Conversation.hidden_for_participant2.is_(False)),
            ),
        )
        .order_by(Conversation.updated_at.desc())
    ).all()
    return [conversation_to_out(db, c, user) for c in conversations]


def list_messages(db: Session, conversation: Conversation) -> list[MessageOut]:
    messages = db.scalars(
        select(Message).where(Message.conversation_id == conversation.id)
        .order_by(Message.created_at.asc()).limit(500)
    ).all()
    return [message_to_out(m) for m in messages]


def total_unread(db: Session, user: User) -> int:
    return db.scalar(
        select(func.count(Message.id)).join(Conversation, Message.conversation_id == Conversation.id)
        .where(
            or_(Conversation.participant1_id == user.id, Conversation.participant2_id == user.id),
            Message.sender_id != user.id,
            Message.is_read.is_(False),
        )
    ) or 0
