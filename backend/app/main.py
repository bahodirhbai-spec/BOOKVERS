from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError

from app.config import settings
from app.database import SessionLocal, init_db
from app.routes import (
    admin, auth, books, categories, chat, dashboard, favorites, files,
    notifications, reader, users,
)
from app.seed import seed


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    if settings.SEED_DEMO:
        with SessionLocal() as db:
            seed(db)
    yield


app = FastAPI(
    title="BOOKVERSE API",
    description="Onlayn kutubxona: kitob o'qish, nashr qilish va muallif bilan suhbat.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    errors = [
        {"field": ".".join(str(p) for p in error["loc"][1:]), "detail": error["msg"]}
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": "Ma'lumotlar noto'g'ri", "errors": errors})


@app.get("/health", tags=["system"])
def health():
    return {"status": "ok", "service": "BOOKVERSE"}


PREFIX = "/api/v1"
for router in (
    auth.router,
    users.router,
    books.router,
    categories.router,
    favorites.router,
    files.router,
    reader.router,
    dashboard.router,
    chat.router,
    notifications.router,
    admin.router,
):
    app.include_router(router, prefix=PREFIX)

app.mount("/uploads", StaticFiles(directory=settings.upload_root, check_dir=False), name="uploads")
app.mount("/", StaticFiles(directory=settings.frontend_root, html=True, check_dir=False), name="frontend")
