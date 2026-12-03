import math

from fastapi import HTTPException, UploadFile
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models import Book, BookFile, BookImage, Category, Favorite, Review, User
from app.schemas.author import AuthorOut
from app.schemas.book import (
    BookFileOut,
    BookImageOut,
    BookOut,
    CategoryOut,
    ReviewOut,
)
from app.services import file_service
from app.utils.validators import slugify

BOOK_LOADERS = (
    selectinload(Book.author),
    selectinload(Book.categories),
    selectinload(Book.images),
    selectinload(Book.files),
)


def unique_slug(db: Session, title: str, exclude_id: int | None = None) -> str:
    base = slugify(title)
    slug = base
    counter = 2
    while True:
        query = select(Book.id).where(Book.slug == slug)
        if exclude_id:
            query = query.where(Book.id != exclude_id)
        if not db.scalar(query):
            return slug
        slug = f"{base}-{counter}"
        counter += 1


def get_book_by_id(db: Session, book_id: int) -> Book:
    book = db.scalar(select(Book).where(Book.id == book_id).options(*BOOK_LOADERS))
    if not book:
        raise HTTPException(404, "Kitob topilmadi")
    return book


def get_book_by_slug(db: Session, slug: str) -> Book:
    book = db.scalar(select(Book).where(Book.slug == slug).options(*BOOK_LOADERS))
    if not book:
        raise HTTPException(404, "Kitob topilmadi")
    return book


def book_to_out(db: Session, book: Book, current_user_id: int | None = None,
                detail: bool = False) -> BookOut:
    rating_avg, rating_count = db.execute(
        select(func.avg(Review.rating), func.count(Review.id)).where(Review.book_id == book.id)
    ).one()
    favorite_count = db.scalar(
        select(func.count()).select_from(Favorite).where(Favorite.book_id == book.id)
    ) or 0
    is_favorite = bool(
        current_user_id and db.scalar(
            select(Favorite).where(Favorite.book_id == book.id, Favorite.user_id == current_user_id)
        )
    )

    payload = {
        "id": book.id,
        "title": book.title,
        "slug": book.slug,
        "description": book.description,
        "author_name": book.author_name,
        "language": book.language,
        "year": book.year,
        "license": book.license,
        "is_free": book.is_free,
        "price": book.price,
        "status": book.status,
        "views": book.views,
        "downloads": book.downloads,
        "cover_url": book.cover_url,
        "created_at": book.created_at,
        "author": AuthorOut.model_validate(book.author),
        "categories": [CategoryOut.model_validate(c) for c in book.categories],
        "images": [BookImageOut.model_validate(i) for i in book.images],
        "files": [BookFileOut.model_validate(f) for f in book.files],
        "rating_avg": round(float(rating_avg or 0), 2),
        "rating_count": rating_count or 0,
        "favorite_count": favorite_count,
        "is_favorite": is_favorite,
    }
    if detail:
        reviews = db.scalars(
            select(Review).where(Review.book_id == book.id).order_by(Review.created_at.desc())
        ).all()
        payload["reviews"] = [
            ReviewOut(
                id=r.id,
                rating=r.rating,
                text=r.text,
                created_at=r.created_at,
                user=AuthorOut.model_validate(r.user),
            )
            for r in reviews
        ]
    return BookOut.model_validate(payload)


def _filters(search, author, category, is_free):
    conditions = [Book.status == "approved"]
    if search:
        like = f"%{search.strip()}%"
        conditions.append(
            or_(Book.title.ilike(like), Book.author_name.ilike(like), Book.description.ilike(like))
        )
    if author:
        conditions.append(Book.author_name.ilike(f"%{author.strip()}%"))
    if category:
        conditions.append(Book.categories.any(Category.slug == category))
    if is_free is not None:
        conditions.append(Book.is_free == is_free)
    return conditions


def list_books(db: Session, *, search=None, author=None, category=None,
               sort="newest", page=1, page_size=12, is_free=None,
               current_user_id=None) -> dict:
    conditions = _filters(search, author, category, is_free)
    total = db.scalar(select(func.count(Book.id)).where(*conditions)) or 0

    query = select(Book).where(*conditions).options(*BOOK_LOADERS)
    if sort == "popular":
        query = query.order_by(Book.views.desc(), Book.created_at.desc())
    elif sort == "title":
        query = query.order_by(Book.title.asc())
    else:
        query = query.order_by(Book.created_at.desc())

    books = db.scalars(query.offset((page - 1) * page_size).limit(page_size)).all()
    return {
        "items": [book_to_out(db, b, current_user_id) for b in books],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


def assert_owner(book: Book, user: User) -> None:
    if book.owner_id != user.id and not user.is_admin:
        raise HTTPException(403, "Faqat kitob egasi bu amalni bajara oladi")


def create_book(db: Session, user: User, data: dict, cover: UploadFile | None,
                images: list[UploadFile], files: list[UploadFile]) -> BookOut:
    category_ids = data.pop("category_ids", []) or []
    book = Book(
        title=data["title"].strip(),
        slug=unique_slug(db, data["title"]),
        description=data.get("description", "") or "",
        author_name=(data.get("author_name") or user.full_name or user.username).strip(),
        owner_id=user.id,
        language=data.get("language") or "uz",
        year=data.get("year"),
        license=data.get("license") or "all-rights-reserved",
        is_free=bool(data.get("is_free", True)),
        price=float(data.get("price") or 0),
    )
    if category_ids:
        book.categories = list(db.scalars(select(Category).where(Category.id.in_(category_ids))).all())

    if cover:
        saved = file_service.save_image(cover, "covers")
        book.cover_url = saved["url"]

    db.add(book)
    db.flush()

    for index, image in enumerate(images):
        saved = file_service.save_image(image, "covers")
        db.add(BookImage(book_id=book.id, url=saved["url"], sort_order=index))

    for upload in files:
        saved = file_service.save_book_file(upload)
        book_file = BookFile(
            book_id=book.id,
            filename=saved["filename"],
            stored_name=saved["stored_name"],
            # Book files are only served through the access-controlled API.
            url="",
            kind="book",
            format=saved["format"],
            mime_type=saved["mime_type"],
            size=saved["size"],
        )
        db.add(book_file)
        db.flush()
        book_file.url = f"/api/v1/files/{book_file.id}/raw"

    db.commit()
    db.refresh(book)
    return book_to_out(db, book, user.id, detail=True)


def update_book(db: Session, book: Book, data: dict) -> BookOut:
    if "title" in data and data["title"]:
        book.title = data["title"].strip()
        book.slug = unique_slug(db, book.title, exclude_id=book.id)
    for field in ("description", "author_name", "language", "year", "license",
                  "is_free", "price", "status"):
        if field in data and data[field] is not None:
            setattr(book, field, data[field])
    if "category_ids" in data and data["category_ids"] is not None:
        book.categories = list(
            db.scalars(select(Category).where(Category.id.in_(data["category_ids"]))).all()
        )
    db.commit()
    db.refresh(book)
    return book_to_out(db, book, detail=True)


def delete_book(db: Session, book: Book) -> None:
    urls = [book.cover_url] + [img.url for img in book.images]
    stored_files = [f.stored_name for f in book.files]
    db.delete(book)
    db.commit()
    for url in urls:
        file_service.remove_file(url)
    for stored_name in stored_files:
        file_service.remove_book_file(stored_name)


def toggle_favorite(db: Session, book: Book, user: User) -> bool:
    existing = db.get(Favorite, (user.id, book.id))
    if existing:
        db.delete(existing)
        result = False
    else:
        db.add(Favorite(user_id=user.id, book_id=book.id))
        result = True
    db.commit()
    return result


def add_review(db: Session, book: Book, user: User, rating: int, text: str) -> ReviewOut:
    existing = db.scalar(select(Review).where(Review.book_id == book.id, Review.user_id == user.id))
    if existing:
        existing.rating = rating
        existing.text = text
        review = existing
    else:
        review = Review(book_id=book.id, user_id=user.id, rating=rating, text=text)
        db.add(review)
    db.commit()
    db.refresh(review)
    return ReviewOut(
        id=review.id, rating=review.rating, text=review.text, created_at=review.created_at,
        user=AuthorOut.model_validate(user),
    )


def get_cover_fallback(title: str) -> str:
    """Used by seed script only."""
    return f"/uploads/covers/{slugify(title)}.svg"


def paginate(total: int, page: int, page_size: int) -> dict:
    return {"pages": max(1, math.ceil(total / page_size)), "page": page}
