import asyncio
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import Conversation, Message, User
from app.schemas.author import AuthorOut
from app.schemas.message import ConversationOut, MessageOut
from app.services import notification_service
from app.services.connection_manager import manager


def other_participant(conversation: Conversation, user: User) -> User:
    return conversation.participant2 if conversation.participant1_id == user.id else conversation.participant1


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
        other_user=AuthorOut.model_validate(other),
        last_message=(last.text[:120] if last else ""),
        unread_count=unread_count(db, conversation.id, user.id),
        updated_at=conversation.updated_at,
    )


def message_to_out(message: Message) -> MessageOut:
    return MessageOut(
        id=message.id,
        conversation_id=message.conversation_id,
        sender_id=message.sender_id,
        text=message.text,
        is_read=message.is_read,
        created_at=message.created_at,
        sender=AuthorOut.model_validate(message.sender),
    )


def get_conversation(db: Session, conversation_id: int, user: User) -> Conversation:
    conversation = db.scalar(
        select(Conversation).where(
            Conversation.id == conversation_id,
            or_(Conversation.participant1_id == user.id, Conversation.participant2_id == user.id),
        )
    )
    if not conversation:
        raise HTTPException(404, "Suhbat topilmadi")
    return conversation


def get_or_create_conversation(db: Session, book_id: int, user: User) -> Conversation:
    from app.models import Book

    book = db.scalar(select(Book).where(Book.id == book_id))
    if not book:
        raise HTTPException(404, "Kitob topilmadi")
    if book.owner_id == user.id:
        raise HTTPException(400, "O'z kitobingiz muallifi bilan suhbat ochib bo'lmaydi")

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
    return conversation


def create_message(db: Session, conversation: Conversation, user: User,
                   text: str) -> MessageOut:
    text = text.strip()
    if not text:
        raise HTTPException(400, "Xabar bo'sh bo'lishi mumkin emas")

    message = Message(conversation_id=conversation.id, sender_id=user.id, text=text)
    db.add(message)
    db.execute(
        Message.__table__.update()
        .where(Message.conversation_id == conversation.id, Message.sender_id != user.id)
        .values(is_read=True)
    )
    conversation.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(message)

    recipient = other_participant(conversation, user)
    notification_service.notify(
        db, recipient.id, "message", "Yangi xabar",
        f"{user.full_name or user.username}: {text[:80]}",
        f"/chat.html?c={conversation.id}",
    )
    payload = {
        "type": "message",
        "conversation_id": conversation.id,
        "message": {
            "id": message.id,
            "conversation_id": message.conversation_id,
            "sender_id": message.sender_id,
            "text": message.text,
            "is_read": message.is_read,
            "created_at": message.created_at.isoformat(),
            "sender": AuthorOut.model_validate(user).model_dump(mode="json"),
        },
    }
    try:
        loop = asyncio.get_running_loop()
        loop.create_task(manager.broadcast([user.id, recipient.id], payload))
        loop.create_task(notification_service.push(recipient.id, {
            "title": "Yangi xabar", "text": text[:80], "link": f"/chat.html?c={conversation.id}"
        }))
    except RuntimeError:
        pass  # called from sync context (HTTP); HTTP response is enough
    return message_to_out(message)


def list_conversations(db: Session, user: User) -> list[ConversationOut]:
    conversations = db.scalars(
        select(Conversation)
        .where(or_(Conversation.participant1_id == user.id, Conversation.participant2_id == user.id))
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
