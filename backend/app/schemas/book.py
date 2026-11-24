from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.author import AuthorOut


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    icon: str | None = None


class BookImageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    url: str
    caption: str | None = None


class BookFileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    filename: str
    format: str
    size: int
    mime_type: str
    kind: str
    url: str


class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    text: str = Field(default="", max_length=5000)


class ReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    rating: int
    text: str
    created_at: datetime
    user: AuthorOut


class BookOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    slug: str
    description: str
    author_name: str
    language: str
    year: int | None = None
    license: str
    is_free: bool
    price: float
    status: str
    views: int
    downloads: int
    cover_url: str | None = None
    created_at: datetime
    author: AuthorOut
    categories: list[CategoryOut] = []
    images: list[BookImageOut] = []
    files: list[BookFileOut] = []
    reviews: list[ReviewOut] = []
    rating_avg: float = 0.0
    rating_count: int = 0
    favorite_count: int = 0
    is_favorite: bool = False


class BookDetailOut(BookOut):
    pass


class BookListOut(BaseModel):
    items: list[BookOut]
    total: int
    page: int
    page_size: int


class BookCreateIn(BaseModel):
    title: str = Field(min_length=1, max_length=250)
    description: str = Field(default="", max_length=20000)
    author_name: str = Field(default="", max_length=150)
    language: str = Field(default="uz", max_length=20)
    year: int | None = Field(default=None, ge=0, le=2100)
    license: str = Field(default="all-rights-reserved", max_length=80)
    is_free: bool = True
    price: float = Field(default=0.0, ge=0)
    category_ids: list[int] = []


class BookUpdateIn(BaseModel):
    title: str | None = Field(default=None, max_length=250)
    description: str | None = Field(default=None, max_length=20000)
    author_name: str | None = Field(default=None, max_length=150)
    language: str | None = Field(default=None, max_length=20)
    year: int | None = Field(default=None, ge=0, le=2100)
    license: str | None = Field(default=None, max_length=80)
    is_free: bool | None = None
    price: float | None = Field(default=None, ge=0)
    status: str | None = None
    category_ids: list[int] | None = None
