from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AuthorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    full_name: str | None = None
    avatar_url: str | None = None
    # Chat presence. Defaults keep non-chat usages (books, reviews) unchanged.
    is_online: bool = False
    last_seen: datetime | None = None
