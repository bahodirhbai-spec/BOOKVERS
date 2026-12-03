import os
from pathlib import Path

TEST_ROOT = Path("/tmp/opencode/bookverse-test")
TEST_ROOT.mkdir(parents=True, exist_ok=True)
DB_PATH = TEST_ROOT / "test.db"
DB_PATH.unlink(missing_ok=True)

os.environ["DATABASE_URL"] = f"sqlite:///{DB_PATH}"
os.environ["UPLOAD_DIR"] = str(TEST_ROOT / "uploads")
os.environ["SECRET_KEY"] = "test-secret-key-that-is-long-enough-for-hs256"
os.environ["SEED_DEMO"] = "false"
# TestClient uses http://testserver, so cookies must not be HTTPS-only here.
os.environ["COOKIE_SECURE"] = "false"
# Password recovery should report as unavailable in tests (no mail server).
os.environ["SMTP_HOST"] = ""
os.environ["BASE_URL"] = "http://testserver"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def guest_client():
    """A separate client with no cookies, i.e. a not-logged-in visitor."""
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def author(client):
    response = client.post("/api/v1/auth/register", json={
        "username": "testauthor",
        "email": "author@example.com",
        "password": "Password123",
        "full_name": "Test Muallif",
    })
    assert response.status_code == 200, response.text
    return response.json()


@pytest.fixture(scope="session")
def reader(client):
    response = client.post("/api/v1/auth/register", json={
        "username": "testreader",
        "email": "reader@example.com",
        "password": "Password123",
        "full_name": "Test Kitobxon",
    })
    assert response.status_code == 200, response.text
    return response.json()


@pytest.fixture(scope="session")
def book(client, author):
    client.post("/api/v1/auth/login", json={
        "email": "author@example.com", "password": "Password123"
    })
    cover = ("cover.svg", b'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>', "image/svg+xml")
    txt = ("book.txt", b"1-bob\nAssalomu alaykum, kitob!\n" * 50, "text/plain")
    response = client.post(
        "/api/v1/books",
        data={
            "title": "Test kitobi",
            "description": "Test tavsif",
            "author_name": "Test Muallif",
            "language": "uz",
            "year": "2026",
            "license": "cc-by",
            "is_free": "true",
            "price": "0",
        },
        files=[("cover", cover), ("images", cover), ("files", txt)],
    )
    assert response.status_code == 201, response.text
    return response.json()
