from datetime import datetime

from pydantic import BaseModel, ConfigDict


class BookmarkOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    page: int
    note: str | None = None
    created_at: datetime


class BookmarkIn(BaseModel):
    page: int
    note: str | None = None


class ProgressIn(BaseModel):
    page: int
    scroll: float = 0.0


class ProgressOut(BaseModel):
    page: int
    scroll: float
    percent: float
    bookmarks: list[BookmarkOut] = []
    book: dict
