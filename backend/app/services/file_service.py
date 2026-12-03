import mimetypes
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile

from app.config import settings
from app.utils.validators import (
    ALLOWED_BOOK_EXT,
    ALLOWED_IMAGE_EXT,
    MAX_BOOK_BYTES,
    MAX_IMAGE_BYTES,
    file_extension,
    safe_filename,
)


def _save(upload: UploadFile, folder: str, allowed: set[str], max_bytes: int) -> dict:
    original = safe_filename(upload.filename or "file")
    ext = file_extension(original)
    if ext not in allowed:
        raise HTTPException(400, f"Fayl formati ruxsat etilmagan: {ext or 'yo‘q'}")
    content = upload.file.read()
    if not content:
        raise HTTPException(400, "Fayl bo'sh")
    if len(content) > max_bytes:
        raise HTTPException(400, f"Fayl juda katta (maks. {max_bytes // (1024 * 1024)} MB)")

    stored_name = f"{uuid.uuid4().hex}{ext}"
    target_dir: Path = settings.upload_root / folder
    target_dir.mkdir(parents=True, exist_ok=True)
    target = target_dir / stored_name
    target.write_bytes(content)

    return {
        "filename": original,
        "stored_name": stored_name,
        "url": f"/uploads/{folder}/{stored_name}",
        "format": ext.lstrip("."),
        "mime_type": upload.content_type or mimetypes.guess_type(original)[0] or "application/octet-stream",
        "size": len(content),
    }


def save_image(upload: UploadFile, subdir: str = "covers") -> dict:
    return _save(upload, subdir, ALLOWED_IMAGE_EXT, MAX_IMAGE_BYTES)


def save_book_file(upload: UploadFile) -> dict:
    return _save(upload, "books", ALLOWED_BOOK_EXT, MAX_BOOK_BYTES)


def save_avatar(upload: UploadFile) -> dict:
    return _save(upload, "avatars", ALLOWED_IMAGE_EXT, MAX_IMAGE_BYTES)


def remove_file(url: str | None) -> None:
    if not url or not url.startswith("/uploads/"):
        return
    target = settings.upload_root / url[len("/uploads/"):]
    try:
        target.unlink(missing_ok=True)
    except OSError:
        pass


def remove_book_file(stored_name: str | None) -> None:
    """Delete a stored book file (not served from the public uploads tree)."""
    if not stored_name:
        return
    target = settings.upload_root / "books" / Path(stored_name).name
    try:
        target.unlink(missing_ok=True)
    except OSError:
        pass
