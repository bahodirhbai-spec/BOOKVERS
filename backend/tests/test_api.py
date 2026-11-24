from fastapi.testclient import TestClient


def login(client: TestClient, email: str) -> None:
    response = client.post("/api/v1/auth/login", json={"email": email, "password": "Password123"})
    assert response.status_code == 200, response.text


def test_health(client):
    assert client.get("/health").json()["status"] == "ok"


def test_auth_flow(client, author, reader):
    assert client.post("/api/v1/auth/login", json={
        "email": "author@example.com", "password": "wrong"
    }).status_code == 401

    response = client.get("/api/v1/auth/me")
    assert response.status_code == 200
    assert response.json()["username"] in ("testauthor", "testreader")

    assert client.post("/api/v1/auth/logout").status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 401


def test_public_registration_and_duplicate(client):
    response = client.post("/api/v1/auth/register", json={
        "username": "dupeuser", "email": "dupe@example.com", "password": "Password123"
    })
    assert response.status_code == 200
    duplicate = client.post("/api/v1/auth/register", json={
        "username": "dupeuser", "email": "other@example.com", "password": "Password123"
    })
    assert duplicate.status_code == 400


def test_categories(client):
    response = client.get("/api/v1/categories")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_book_upload_list_and_details(client, book):
    login(client, "author@example.com")
    assert book["title"] == "Test kitobi"
    assert book["slug"] == "test-kitobi"
    assert book["cover_url"].startswith("/uploads/covers/")
    assert len(book["files"]) == 1
    assert len(book["images"]) == 1
    assert book["author"]["username"] == "testauthor"

    listed = client.get("/api/v1/books", params={"search": "Test"})
    assert listed.status_code == 200, listed.text
    assert listed.json()["total"] >= 1
    assert any(b["id"] == book["id"] for b in listed.json()["items"])

    detail = client.get(f"/api/v1/books/{book['slug']}")
    assert detail.status_code == 200, detail.text
    assert detail.json()["id"] == book["id"]

    viewed = client.post(f"/api/v1/books/{book['id']}/view")
    assert viewed.json()["views"] >= 1

    raw = client.get(book["files"][0]["url"])
    assert raw.status_code == 200
    assert "1-bob" in raw.text


def test_favorite_review_and_progress(client, book):
    login(client, "reader@example.com")

    fav = client.post(f"/api/v1/books/{book['id']}/favorite")
    assert fav.json()["favorite"] is True
    assert any(b["id"] == book["id"] for b in client.get("/api/v1/favorites").json())

    review = client.post(f"/api/v1/books/{book['id']}/reviews",
                         json={"rating": 5, "text": "Zo'r kitob"})
    assert review.status_code == 201, review.text
    assert review.json()["rating"] == 5

    progress = client.put(f"/api/v1/reader/progress/{book['id']}",
                          json={"page": 4, "scroll": 120.5})
    assert progress.status_code == 200, progress.text
    assert progress.json()["page"] == 4
    assert progress.json()["percent"] > 0

    bookmark = client.post(f"/api/v1/books/{book['id']}/bookmarks",
                           json={"page": 4, "note": "Bu yerga qaytaman"})
    assert bookmark.status_code == 201
    assert len(client.get(f"/api/v1/reader/progress/{book['id']}").json()["bookmarks"]) == 1


def test_chat_and_notifications(client, book):
    login(client, "reader@example.com")
    conversation = client.post("/api/v1/conversations", json={
        "book_id": book["id"], "message": "Assalomu alaykum!"
    })
    assert conversation.status_code == 201, conversation.text
    cid = conversation.json()["id"]
    assert conversation.json()["other_user"]["username"] == "testauthor"

    sent = client.post(f"/api/v1/conversations/{cid}/messages", json={"text": "Kitob haqida savolim bor"})
    assert sent.status_code == 201, sent.text
    assert sent.json()["text"] == "Kitob haqida savolim bor"

    messages = client.get(f"/api/v1/conversations/{cid}/messages")
    assert messages.status_code == 200
    assert len(messages.json()) >= 2

    login(client, "author@example.com")
    inbox = client.get("/api/v1/conversations")
    assert len(inbox.json()) >= 1
    assert inbox.json()[0]["unread_count"] >= 1
    notifications = client.get("/api/v1/notifications")
    assert any(n["type"] == "message" for n in notifications.json())

    assert client.post(f"/api/v1/conversations/{cid}/read").status_code == 200
    assert client.get("/api/v1/conversations").json()[0]["unread_count"] == 0


def test_dashboard_and_permissions(client, book):
    login(client, "author@example.com")
    stats = client.get("/api/v1/dashboard/stats")
    assert stats.status_code == 200
    assert stats.json()["books"] >= 1
    assert stats.json()["total_views"] >= 1
    assert client.get("/api/v1/dashboard/activity").status_code == 200

    login(client, "reader@example.com")
    assert client.delete(f"/api/v1/books/{book['id']}").status_code == 403
    assert client.get("/api/v1/admin/users").status_code == 403


def test_author_profile_and_update(client, book):
    login(client, "author@example.com")
    updated = client.put("/api/v1/users/me", json={"bio": "Men muallifman"})
    assert updated.json()["bio"] == "Men muallifman"

    profile = client.get("/api/v1/users/testauthor")
    assert profile.status_code == 200, profile.text
    assert profile.json()["stats"]["books"] >= 1
    assert any(b["id"] == book["id"] for b in profile.json()["books"])

    login(client, "reader@example.com")
    assert client.post("/api/v1/users/testauthor/follow").json()["following"] is True
    assert client.get("/api/v1/users/testauthor").json()["following"] is True


def test_book_update_and_report(client, book):
    login(client, "author@example.com")
    changed = client.put(f"/api/v1/books/{book['id']}", json={"title": "Test kitobi 2"})
    assert changed.status_code == 200, changed.text
    assert changed.json()["title"] == "Test kitobi 2"

    login(client, "reader@example.com")
    assert client.post(f"/api/v1/books/{book['id']}/report",
                       data={"reason": "Mualliflik huquqi buzilgan"}).status_code == 200


def test_websocket_message(client, book):
    login(client, "reader@example.com")
    conversation = client.post("/api/v1/conversations", json={
        "book_id": book["id"], "message": "Salom"
    }).json()
    cid = conversation["id"]
    with client.websocket_connect("/api/v1/ws") as ws:
        assert ws.receive_json()["type"] == "connected"
        ws.send_json({"type": "ping"})
        assert ws.receive_json()["type"] == "pong"
        ws.send_json({"type": "message", "conversation_id": cid, "text": "Real vaqt xabari"})
        data = ws.receive_json()
        assert data["type"] in ("message_sent", "message")
