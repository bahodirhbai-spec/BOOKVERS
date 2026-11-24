from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Category
from app.routes.deps import require_admin
from app.schemas.book import CategoryOut

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[CategoryOut])
def categories(db: Session = Depends(get_db)):
    return db.scalars(select(Category).order_by(Category.name)).all()


@router.post("", response_model=CategoryOut, status_code=201)
def create_category(name: str, slug: str | None = None, icon: str | None = None,
                    db: Session = Depends(get_db), admin=Depends(require_admin)):
    from app.utils.validators import slugify

    slug = slug or slugify(name)
    if db.scalar(select(Category).where(Category.slug == slug)):
        raise HTTPException(400, "Bu kategoriya bor")
    category = Category(name=name, slug=slug, icon=icon)
    db.add(category)
    db.commit()
    db.refresh(category)
    return category
