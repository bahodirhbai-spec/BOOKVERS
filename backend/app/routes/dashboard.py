from datetime import datetime

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Book, Conversation, Favorite, Message, Review, User
from app.routes.deps import get_current_user
from app.services import chat_service

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/stats")
def stats(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    book_ids = db.scalars(select(Book.id).where(Book.owner_id == user.id)).all()
    books_count = len(book_ids)
    views = db.scalar(
        select(func.coalesce(func.sum(Book.views), 0)).where(Book.owner_id == user.id)
    ) or 0
    favorites = (
        db.scalar(select(func.count()).select_from(Favorite).where(Favorite.book_id.in_(book_ids)))
        or 0
    ) if book_ids else 0
    conversations = db.scalar(
        select(func.count(Conversation.id)).where(
            (Conversation.participant1_id == user.id) | (Conversation.participant2_id == user.id)
        )
    ) or 0
    return {
        "books": books_count,
        "total_views": views,
        "total_favorites": favorites,
        "conversations": conversations,
        "unread": chat_service.total_unread(db, user),
    }


@router.get("/activity")
def activity(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    events: list[dict] = []
    book_ids = db.scalars(select(Book.id).where(Book.owner_id == user.id)).all()

    for message in db.scalars(
        select(Message).where(Message.sender_id != user.id).order_by(Message.created_at.desc()).limit(5)
    ).all():
        conv = message.conversation
        if conv and user.id in (conv.participant1_id, conv.participant2_id):
            events.append({
                "type": "message",
                "text": f"Yangi xabar: {message.text[:70]}",
                "created_at": message.created_at.isoformat(),
            })
    for review in db.scalars(
        select(Review).where(Review.book_id.in_(book_ids)).order_by(Review.created_at.desc()).limit(5)
    ).all() if book_ids else []:
        events.append({
            "type": "review",
            "text": f"Kitobingizga {review.rating} yulduz: {review.text[:60]}",
            "created_at": review.created_at.isoformat(),
        })
    for book in db.scalars(
        select(Book).where(Book.owner_id == user.id).order_by(Book.created_at.desc()).limit(5)
    ).all():
        events.append({
            "type": "book",
            "text": f"“{book.title}” kitobi joylashtirildi",
            "created_at": book.created_at.isoformat(),
        })
    events.sort(key=lambda e: e["created_at"], reverse=True)
    return events[:10]
