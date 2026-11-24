import re
import unicodedata

USERNAME_RE = re.compile(r"^[a-zA-Z0-9_]{3,30}$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
ALLOWED_IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"}
ALLOWED_BOOK_EXT = {".pdf", ".epub", ".txt", ".fb2", ".mobi"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_BOOK_BYTES = 100 * 1024 * 1024


def valid_username(username: str) -> bool:
    return bool(USERNAME_RE.match(username))


def valid_email(email: str) -> bool:
    return bool(EMAIL_RE.match(email))


def slugify(value: str) -> str:
    value = unicodedata.normalize("NFKD", value.lower())
    value = "".join(ch for ch in value if not unicodedata.combining(ch))
    value = re.sub(r"[^a-z0-9]+", "-", value).strip("-")
    return value or "book"


def file_extension(filename: str) -> str:
    return "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""


def safe_filename(filename: str) -> str:
    """Keep only a safe basename (never trust client-provided paths)."""
    name = filename.replace("\\", "/").rsplit("/", 1)[-1]
    name = re.sub(r"[^a-zA-Z0-9._-]+", "_", name).strip("._") or "file"
    return name[:120]
