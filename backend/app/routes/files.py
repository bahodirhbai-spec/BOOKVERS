from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import BookFile, User
from app.routes.deps import optional_user

router = APIRouter(prefix="/files", tags=["files"])


@router.get("/{file_id}/raw")
def raw_file(file_id: int, download: bool = False, db: Session = Depends(get_db),
             user: User | None = Depends(optional_user)):
    file = db.get(BookFile, file_id)
    if not file:
        raise HTTPException(404, "Fayl topilmadi")
    book = file.book
    privileged = bool(user and (user.id == book.owner_id or user.is_admin))
    if book.status != "approved" and not privileged:
        raise HTTPException(403, "Bu fayl ko'rinmaydi")
    # Free books can be read by guests; paid books require an account.
    if not book.is_free and not privileged:
        raise HTTPException(403, "Bu kitob pullik")
    if download:
        if not user:
            raise HTTPException(401, "Yuklab olish uchun avval tizimga kiring")
        book.downloads += 1
        db.commit()
    path = settings.upload_root / "books" / file.stored_name
    if not path.exists():
        raise HTTPException(404, "Fayl omborda topilmadi")
    return FileResponse(
        path,
        media_type=file.mime_type,
        filename=file.filename if download else None,
        content_disposition_type="attachment" if download else "inline",
    )
