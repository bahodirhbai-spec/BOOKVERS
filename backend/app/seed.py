"""Idempotent starter data: categories and demo accounts (no sample books)."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Category, User
from app.utils.security import hash_password

CATEGORIES = [
    ("Badiiy adabiyot", "fiction", "book"),
    ("Fantastika", "fantasy", "sparkles"),
    ("Detektiv", "detective", "search"),
    ("Romantika", "romance", "heart"),
    ("Qissa va novella", "short-stories", "feather"),
    ("She'riyat", "poetry", "pen"),
    ("Bolalar adabiyoti", "children", "smile"),
    ("Tarix", "history", "landmark"),
    ("Biografiya", "biography", "user"),
    ("Fan va ilm", "science", "atom"),
    ("Texnologiya", "technology", "cpu"),
    ("Psixologiya", "psychology", "brain"),
    ("Iqtisodiyot", "economics", "chart"),
    ("Falsafa", "philosophy", "bulb"),
    ("Diniy", "religion", "moon"),
    ("Sog'liq va turmush", "health", "heart"),
    ("Til va adabiyot", "linguistics", "book"),
    ("San'at", "art", "palette"),
]


def seed_categories(db: Session) -> None:
    """Ensure the reference category list exists (system data)."""
    for name, slug, icon in CATEGORIES:
        if not db.scalar(select(Category).where(Category.slug == slug)):
            db.add(Category(name=name, slug=slug, icon=icon))
    db.commit()


def seed_demo_users(db: Session) -> None:
    """Create the demo author/admin accounts. Only called when SEED_DEMO is on."""
    if not settings.DEMO_AUTHOR_PASSWORD or not settings.DEMO_ADMIN_PASSWORD:
        raise RuntimeError(
            "DEMO_AUTHOR_PASSWORD va DEMO_ADMIN_PASSWORD .env faylida bo'lishi shart"
        )

    author = db.scalar(select(User).where(User.username == "muallif"))
    if not author:
        author = User(
            username="muallif", email="muallif@example.com",
            hashed_password=hash_password(settings.DEMO_AUTHOR_PASSWORD),
            full_name="Namuna muallif",
            bio="Sinov akkaunti. Haqiqiy kitoblar faqat ro'yxatdan o'tgan mualliflar tomonidan qo'shiladi.",
        )
        db.add(author)
        db.commit()
        db.refresh(author)

    admin = db.scalar(select(User).where(User.username == "admin"))
    if not admin:
        db.add(User(
            username="admin", email="admin@example.com",
            hashed_password=hash_password(settings.DEMO_ADMIN_PASSWORD),
            full_name="BOOKVERSE Admin", is_admin=True,
        ))
        db.commit()

    # Sample books are intentionally NOT created. Real authors add books from
    # the dashboard, so the public library only shows genuine uploads.


def seed(db: Session) -> None:
    seed_categories(db)
    seed_demo_users(db)
