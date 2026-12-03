from fastapi import APIRouter, Depends, HTTPException, UploadFile
from fastapi import File as UploadFileParam
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Book, Favorite, Follow, User
from app.routes.deps import get_current_user, optional_user
from app.schemas.user import PublicUserOut, UserOut, UserProfileOut, UserUpdateIn
from app.schemas.message import BlockedUserOut
from app.services import block_service, book_service, file_service

router = APIRouter(prefix="/users", tags=["users"])


@router.put("/me", response_model=UserOut)
def update_me(data: UserUpdateIn, db: Session = Depends(get_db),
              user: User = Depends(get_current_user)):
    if data.full_name is not None:
        user.full_name = data.full_name
    if data.bio is not None:
        user.bio = data.bio
    db.commit()
    db.refresh(user)
    return user


@router.post("/me/avatar", response_model=UserOut)
def avatar(file: UploadFile = UploadFileParam(...), db: Session = Depends(get_db),
           user: User = Depends(get_current_user)):
    saved = file_service.save_avatar(file, "avatars")
    if user.avatar_url:
        file_service.remove_file(user.avatar_url)
    user.avatar_url = saved["url"]
    db.commit()
    db.refresh(user)
    return user


@router.post("/{username}/follow")
def follow(username: str, db: Session = Depends(get_db),
           user: User = Depends(get_current_user)):
    target = db.scalar(select(User).where(User.username == username))
    if not target:
        raise HTTPException(404, "Foydalanuvchi topilmadi")
    if target.id == user.id:
        raise HTTPException(400, "O'zingizga obuna bo'la olmaysiz")
    existing = db.get(Follow, (user.id, target.id))
    if existing:
        db.delete(existing)
        following = False
    else:
        db.add(Follow(follower_id=user.id, following_id=target.id))
        following = True
    db.commit()
    return {"following": following}


@router.get("/blocks", response_model=list[BlockedUserOut])
def blocked_users(db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    """Users blocked by me — shown in the chat block manager."""
    return block_service.list_blocked(db, user)


@router.post("/{user_id}/block")
def block_user(user_id: int, db: Session = Depends(get_db),
               user: User = Depends(get_current_user)):
    changed = block_service.block(db, user, user_id)
    return {"blocked": True, "changed": changed}


@router.delete("/{user_id}/block")
def unblock_user(user_id: int, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    changed = block_service.unblock(db, user, user_id)
    return {"blocked": False, "changed": changed}


@router.get("/{username}", response_model=UserProfileOut)
def profile(username: str, db: Session = Depends(get_db),
            current: User | None = Depends(optional_user)):
    target = db.scalar(select(User).where(User.username == username))
    if not target:
        raise HTTPException(404, "Foydalanuvchi topilmadi")
    books = db.scalars(
        select(Book).where(Book.owner_id == target.id, Book.status == "approved")
        .order_by(Book.created_at.desc())
    ).all()
    book_ids = [b.id for b in books]
    total_favorites = (
        db.scalar(
            select(func.count()).select_from(Favorite).where(Favorite.book_id.in_(book_ids))
        ) or 0
    ) if book_ids else 0
    following = bool(current and db.get(Follow, (current.id, target.id)))
    return {
        "user": PublicUserOut.model_validate(target),
        "books": [book_service.book_to_out(db, b, current.id if current else None) for b in books],
        "stats": {"books": len(books), "views": sum(b.views for b in books),
                  "favorites": total_favorites},
        "following": following,
    }
