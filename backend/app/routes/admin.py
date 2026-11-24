from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Book, Report, User
from app.routes.deps import require_admin
from app.schemas.book import BookOut
from app.schemas.user import UserOut
from app.services import book_service

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/users", response_model=list[UserOut])
def users(db: Session = Depends(get_db), admin=Depends(require_admin)):
    return db.scalars(select(User).order_by(User.created_at.desc()).limit(200)).all()


@router.get("/books", response_model=list[BookOut])
def books(status: str | None = None, db: Session = Depends(get_db), admin=Depends(require_admin)):
    query = select(Book)
    if status:
        query = query.where(Book.status == status)
    return [book_service.book_to_out(db, b, admin.id) for b in db.scalars(query.limit(200)).all()]


@router.post("/books/{book_id}/moderate", response_model=BookOut)
def moderate(book_id: int, status: str, db: Session = Depends(get_db),
             admin=Depends(require_admin)):
    if status not in ("approved", "rejected", "pending"):
        raise HTTPException(400, "Noto'g'ri holat")
    book = book_service.get_book_by_id(db, book_id)
    book.status = status
    db.commit()
    return book_service.book_to_out(db, book, admin.id)


@router.get("/reports")
def reports(db: Session = Depends(get_db), admin=Depends(require_admin)):
    items = db.scalars(select(Report).order_by(Report.created_at.desc()).limit(200)).all()
    return [
        {
            "id": r.id, "reason": r.reason, "status": r.status,
            "book": {"id": r.book.id, "title": r.book.title},
            "user": r.user.username, "created_at": r.created_at.isoformat(),
        }
        for r in items
    ]


@router.post("/reports/{report_id}")
def resolve_report(report_id: int, action: str, db: Session = Depends(get_db),
                   admin=Depends(require_admin)):
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(404, "Shikoyat topilmadi")
    report.status = "resolved" if action == "resolve" else "dismissed"
    if action == "resolve":
        book = db.get(Book, report.book_id)
        if book:
            book.status = "rejected"
    db.commit()
    return {"message": "Shikoyat ko'rib chiqildi"}
