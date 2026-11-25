from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.author import AuthorOut


class ConversationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    book: dict
    other_user: AuthorOut
    last_message: str = ""
    unread_count: int = 0
    updated_at: datetime
    # Blocking state from the current user's point of view.
    blocked_by_me: bool = False
    blocked_by_other: bool = False


class MessageIn(BaseModel):
    text: str


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    conversation_id: int
    sender_id: int
    text: str
    is_read: bool
    read_at: datetime | None = None
    created_at: datetime
    sender: AuthorOut | None = None


class ConversationStartIn(BaseModel):
    book_id: int
    message: str = "Assalomu alaykum! Kitobingiz haqida suhbatlashishni xohlardim."


class BlockedUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    full_name: str | None = None
    avatar_url: str | None = None
    is_online: bool = False
    last_seen: datetime | None = None
    blocked_at: datetime | None = None


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    type: str
    title: str
    text: str
    link: str | None = None
    is_read: bool
    created_at: datetime
