"""All SQLAlchemy models (imported together so relationships resolve)."""

from app.models.base import Base  # noqa: F401
from app.models.user import User  # noqa: F401
from app.models.category import Category  # noqa: F401
from app.models.book import Book, BookImage, BookFile, book_categories  # noqa: F401
from app.models.favorite import Favorite  # noqa: F401
from app.models.bookmark import Bookmark  # noqa: F401
from app.models.reading_progress import ReadingProgress  # noqa: F401
from app.models.review import Review  # noqa: F401
from app.models.message import Conversation, Message  # noqa: F401
from app.models.blocked_user import BlockedUser  # noqa: F401
from app.models.notification import Notification  # noqa: F401
from app.models.follow import Follow  # noqa: F401
from app.models.report import Report  # noqa: F401

__all__ = [
    "Base",
    "User",
    "Category",
    "Book",
    "BookImage",
    "BookFile",
    "book_categories",
    "Favorite",
    "Bookmark",
    "ReadingProgress",
    "Review",
    "Conversation",
    "Message",
    "BlockedUser",
    "Notification",
    "Follow",
    "Report",
]
