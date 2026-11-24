from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Book, Bookmark, ReadingProgress, User
from app.routes.deps import get_current_user, optional_user
from app.schemas.common import MessageResponse
from app.schemas.reader import BookmarkIn, BookmarkOut, ProgressIn, ProgressOut
from app.services import book_service

router = APIRouter(tags=["reader"])


def _book_info(book: Book) -> dict:
    return {"id": book.id, "title": book.title, "slug": book.slug,
            "cover_url": book.cover_url}


def _empty_progress(book: Book) -> ProgressOut:
    return ProgressOut(page=1, scroll=0, percent=0, bookmarks=[], book=_book_info(book))


@router.get("/reader/progress/{book_id}", response_model=ProgressOut)
def get_progress(book_id: int, db: Session = Depends(get_db),
                 user: User | None = Depends(optional_user)):
    book = book_service.get_book_by_id(db, book_id)
    if not user:
        return _empty_progress(book)
    progress = db.get(ReadingProgress, (user.id, book.id))
    bookmarks = db.scalars(
        select(Bookmark).where(Bookmark.user_id == user.id, Bookmark.book_id == book.id)
        .order_by(Bookmark.page)
    ).all()
    if not progress:
        return ProgressOut(page=1, scroll=0, percent=0,
                           bookmarks=[BookmarkOut.model_validate(b) for b in bookmarks],
                           book=_book_info(book))
    return ProgressOut(
        page=progress.page, scroll=progress.scroll, percent=progress.percent,
        bookmarks=[BookmarkOut.model_validate(b) for b in bookmarks],
        book=_book_info(book),
    )


@router.put("/reader/progress/{book_id}", response_model=ProgressOut)
def save_progress(book_id: int, data: ProgressIn, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    book = book_service.get_book_by_id(db, book_id)
    progress = db.get(ReadingProgress, (user.id, book.id))
    if not progress:
        progress = ReadingProgress(user_id=user.id, book_id=book.id)
        db.add(progress)
    progress.page = max(1, data.page)
    progress.scroll = max(0.0, data.scroll)
    progress.percent = min(100.0, max(0.0, round(data.page / 10.0, 2)))
    db.commit()
    return get_progress(book_id, db, user)


@router.post("/books/{book_id}/bookmarks", response_model=BookmarkOut, status_code=201)
def add_bookmark(book_id: int, data: BookmarkIn, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    book_service.get_book_by_id(db, book_id)
    bookmark = Bookmark(user_id=user.id, book_id=book_id, page=max(1, data.page), note=data.note)
    db.add(bookmark)
    db.commit()
    db.refresh(bookmark)
    return BookmarkOut.model_validate(bookmark)


@router.delete("/bookmarks/{bookmark_id}", response_model=MessageResponse)
def delete_bookmark(bookmark_id: int, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    bookmark = db.get(Bookmark, bookmark_id)
    if not bookmark or bookmark.user_id != user.id:
        raise HTTPException(404, "Xatcho'p topilmadi")
    db.delete(bookmark)
    db.commit()
    return {"message": "Xatcho'p o'chirildi"}
