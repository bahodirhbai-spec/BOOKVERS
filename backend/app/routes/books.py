from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Book, BookFile, Report, Review, User
from app.routes.deps import get_current_user, optional_user
from app.schemas.book import (
    BookFileOut,
    BookListOut,
    BookOut,
    BookUpdateIn,
    ReviewIn,
    ReviewOut,
)
from app.schemas.common import MessageResponse
from app.services import book_service

router = APIRouter(prefix="/books", tags=["books"])


@router.get("")
def list_books(
    search: str | None = None,
    author: str | None = None,
    category: str | None = None,
    sort: str = "newest",
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=60),
    is_free: bool | None = None,
    db: Session = Depends(get_db),
    current: User | None = Depends(optional_user),
) -> BookListOut:
    return book_service.list_books(
        db, search=search, author=author, category=category, sort=sort,
        page=page, page_size=page_size, is_free=is_free,
        current_user_id=current.id if current else None,
    )


@router.get("/me", response_model=list[BookOut])
def my_books(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    books = db.scalars(
        select(Book).where(Book.owner_id == user.id).order_by(Book.created_at.desc())
    ).all()
    return [book_service.book_to_out(db, b, user.id, detail=True) for b in books]


@router.post("", response_model=BookOut, status_code=201)
def create_book(
    title: Annotated[str, Form(min_length=1, max_length=250)],
    description: Annotated[str, Form()] = "",
    author_name: Annotated[str, Form()] = "",
    language: Annotated[str, Form()] = "uz",
    year: Annotated[int | None, Form()] = None,
    license: Annotated[str, Form()] = "all-rights-reserved",
    is_free: Annotated[str, Form()] = "true",
    price: Annotated[float, Form()] = 0,
    category_ids: Annotated[list[int], Form()] = [],
    cover: Annotated[UploadFile | None, File()] = None,
    images: Annotated[list[UploadFile], File()] = [],
    files: Annotated[list[UploadFile], File()] = [],
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    data = {
        "title": title,
        "description": description,
        "author_name": author_name,
        "language": language,
        "year": year,
        "license": license,
        "is_free": is_free.lower() in ("true", "1", "yes", "on"),
        "price": price,
        "category_ids": category_ids,
    }
    return book_service.create_book(db, user, data, cover, images, files)


@router.get("/{slug}", response_model=BookOut)
def book_details(slug: str, db: Session = Depends(get_db),
                 current: User | None = Depends(optional_user)):
    book = (
        book_service.get_book_by_id(db, int(slug))
        if slug.isdigit() else book_service.get_book_by_slug(db, slug)
    )
    if book.status != "approved" and (not current or (current.id != book.owner_id and not current.is_admin)):
        raise HTTPException(404, "Kitob topilmadi")
    return book_service.book_to_out(db, book, current.id if current else None, detail=True)


@router.put("/{book_id}", response_model=BookOut)
def update_book(book_id: int, data: BookUpdateIn, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    book = book_service.get_book_by_id(db, book_id)
    book_service.assert_owner(book, user)
    return book_service.update_book(db, book, data.model_dump(exclude_unset=True))


@router.delete("/{book_id}", response_model=MessageResponse)
def delete_book(book_id: int, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    book = book_service.get_book_by_id(db, book_id)
    book_service.assert_owner(book, user)
    book_service.delete_book(db, book)
    return {"message": "Kitob o'chirildi"}


@router.post("/{book_id}/view")
def record_view(book_id: int, db: Session = Depends(get_db)):
    book = book_service.get_book_by_id(db, book_id)
    book.views += 1
    db.commit()
    return {"views": book.views}


@router.post("/{book_id}/favorite")
def toggle_favorite(book_id: int, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    book = book_service.get_book_by_id(db, book_id)
    return {"favorite": book_service.toggle_favorite(db, book, user)}


@router.get("/{book_id}/reviews", response_model=list[ReviewOut])
def reviews(book_id: int, db: Session = Depends(get_db)):
    return book_service.book_to_out(db, book_service.get_book_by_id(db, book_id), detail=True).reviews


@router.post("/{book_id}/reviews", response_model=ReviewOut, status_code=201)
def add_review(book_id: int, data: ReviewIn, db: Session = Depends(get_db),
               user: User = Depends(get_current_user)):
    book = book_service.get_book_by_id(db, book_id)
    return book_service.add_review(db, book, user, data.rating, data.text)


@router.get("/{book_id}/files", response_model=list[BookFileOut])
def book_files(book_id: int, db: Session = Depends(get_db),
               current: User | None = Depends(optional_user)):
    book = book_service.get_book_by_id(db, book_id)
    if book.status != "approved" and (
        not current or (current.id != book.owner_id and not current.is_admin)
    ):
        raise HTTPException(404, "Kitob topilmadi")
    return [BookFileOut.model_validate(f) for f in book.files]


@router.post("/{book_id}/report", response_model=MessageResponse)
async def report(book_id: int, request: Request, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    """Accept both JSON ({reason}) and multipart/form-data (reason=...)."""
    if "application/json" in request.headers.get("content-type", ""):
        try:
            payload = await request.json()
        except Exception:
            payload = {}
        reason = str(payload.get("reason", ""))
    else:
        form = await request.form()
        reason = str(form.get("reason", ""))
    reason = reason.strip()
    if len(reason) < 5:
        raise HTTPException(400, "Shikoyat sababini kamida 5 belgida yozing")
    book_service.get_book_by_id(db, book_id)
    db.add(Report(user_id=user.id, book_id=book_id, reason=reason))
    db.commit()
    return {"message": "Shikoyat admin tomonidan ko'rib chiqiladi"}
