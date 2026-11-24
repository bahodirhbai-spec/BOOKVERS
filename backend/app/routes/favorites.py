from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Book, Favorite, User
from app.routes.deps import get_current_user
from app.schemas.book import BookOut
from app.services import book_service

router = APIRouter(prefix="/favorites", tags=["favorites"])


@router.get("", response_model=list[BookOut])
def favorites(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    books = db.scalars(
        select(Book).join(Favorite, Favorite.book_id == Book.id)
        .where(Favorite.user_id == user.id).order_by(Favorite.created_at.desc())
    ).all()
    return [book_service.book_to_out(db, b, user.id) for b in books]
