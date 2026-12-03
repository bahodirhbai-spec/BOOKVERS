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


def test_guest_can_read_free_book(guest_client, book):
    """Reading a free book must work without an account."""
    file_id = book["files"][0]["id"]

    files = guest_client.get(f"/api/v1/books/{book['id']}/files")
    assert files.status_code == 200, files.text
    assert len(files.json()) == 1

    raw = guest_client.get(f"/api/v1/files/{file_id}/raw")
    assert raw.status_code == 200, raw.text
    assert "1-bob" in raw.text

    progress = guest_client.get(f"/api/v1/reader/progress/{book['id']}")
    assert progress.status_code == 200, progress.text
    assert progress.json()["bookmarks"] == []
    assert progress.json()["book"]["title"] == book["title"]


def test_guest_cannot_save_or_download(guest_client, book):
    """Saving progress and downloading still require an account."""
    file_id = book["files"][0]["id"]

    progress = guest_client.put(
        f"/api/v1/reader/progress/{book['id']}",
        json={"page": 2, "scroll": 0},
    )
    assert progress.status_code == 401, progress.text

    bookmark = guest_client.post(
        f"/api/v1/books/{book['id']}/bookmarks",
        json={"page": 2, "note": "guest"},
    )
    assert bookmark.status_code == 401, bookmark.text

    download = guest_client.get(
        f"/api/v1/files/{file_id}/raw", params={"download": "true"}
    )
    assert download.status_code == 401, download.text


def test_logged_in_user_can_download(client, book):
    login(client, "reader@example.com")
    file_id = book["files"][0]["id"]
    download = client.get(
        f"/api/v1/files/{file_id}/raw", params={"download": "true"}
    )
    assert download.status_code == 200, download.text
    assert "attachment" in download.headers.get("content-disposition", "")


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


def test_read_receipts_and_presence(client, book, author):
    # A freshly sent message starts unread, without a read timestamp.
    login(client, "reader@example.com")
    cid = next(c["id"] for c in client.get("/api/v1/conversations").json()
               if c["other_user"]["username"] == "testauthor")
    sent = client.post(f"/api/v1/conversations/{cid}/messages",
                       json={"text": "O'qilishini tekshiraman"}).json()
    assert sent["is_read"] is False
    assert sent["read_at"] is None

    # The recipient gets an exact presence payload in conversation lists.
    login(client, "author@example.com")
    conv = next(c for c in client.get("/api/v1/conversations").json() if c["id"] == cid)
    assert "last_seen" in conv["other_user"]
    assert conv["other_user"]["last_seen"] is not None
    assert conv["other_user"]["is_online"] is False
    assert "blocked_by_me" in conv and "blocked_by_other" in conv

    # Opening the chat marks it read and notifies the sender over the socket.
    with client.websocket_connect("/api/v1/ws") as ws:
        assert ws.receive_json()["type"] == "connected"
        assert client.post(f"/api/v1/conversations/{cid}/read").status_code == 200
        event = ws.receive_json()
        assert event["type"] == "read"
        assert event["conversation_id"] == cid
        assert sent["id"] in event["message_ids"]

    login(client, "reader@example.com")
    updated = next(m for m in client.get(f"/api/v1/conversations/{cid}/messages").json()
                   if m["id"] == sent["id"])
    assert updated["is_read"] is True
    assert updated["read_at"] is not None


def test_block_and_unblock(client, book, author):
    author_id = author["id"]
    login(client, "reader@example.com")
    assert client.post(f"/api/v1/users/{author_id}/block").json()["blocked"] is True
    blocked = client.get("/api/v1/users/blocks").json()
    assert any(u["id"] == author_id for u in blocked)

    cid = next(c["id"] for c in client.get("/api/v1/conversations").json()
               if c["other_user"]["username"] == "testauthor")
    conv = next(c for c in client.get("/api/v1/conversations").json() if c["id"] == cid)
    assert conv["blocked_by_me"] is True
    # Both directions are stopped while blocked.
    assert client.post(f"/api/v1/conversations/{cid}/messages",
                       json={"text": "Blok paytida"}).status_code == 403
    assert client.post("/api/v1/conversations", json={
        "book_id": book["id"], "message": "Yana yozaman"
    }).status_code == 403

    login(client, "author@example.com")
    conv = next(c for c in client.get("/api/v1/conversations").json() if c["id"] == cid)
    assert conv["blocked_by_other"] is True
    assert client.post(f"/api/v1/conversations/{cid}/messages",
                       json={"text": "Men ham yozolmayman"}).status_code == 403

    login(client, "reader@example.com")
    assert client.delete(f"/api/v1/users/{author_id}/block").json()["blocked"] is False
    assert client.get("/api/v1/users/blocks").json() == []
    assert client.post(f"/api/v1/conversations/{cid}/messages",
                       json={"text": "Blokdan keyin"}).status_code == 201


def _reader_author_conversation_id(client, book):
    login(client, "reader@example.com")
    conversations = client.get("/api/v1/conversations").json()
    for c in conversations:
        if c["other_user"]["username"] == "testauthor" and c["book"]["id"] == book["id"]:
            return c["id"]
    response = client.post("/api/v1/conversations", json={
        "book_id": book["id"], "message": "Sinov suhbati"
    })
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_read_receipts_both_directions(client, book, author):
    """Both sides get ✓/✓✓ behaviour for the messages *they* send."""
    cid = _reader_author_conversation_id(client, book)

    # Author -> reader
    login(client, "author@example.com")
    first = client.post(f"/api/v1/conversations/{cid}/messages",
                        json={"text": "Muallifdan xabar"}).json()
    assert first["is_read"] is False
    login(client, "reader@example.com")
    with client.websocket_connect("/api/v1/ws") as ws:
        assert ws.receive_json()["type"] == "connected"
        assert client.post(f"/api/v1/conversations/{cid}/read").status_code == 200
        event = ws.receive_json()
        assert event["type"] == "read" and first["id"] in event["message_ids"]
    login(client, "author@example.com")
    first_now = next(m for m in client.get(f"/api/v1/conversations/{cid}/messages").json()
                     if m["id"] == first["id"])
    assert first_now["is_read"] is True and first_now["read_at"] is not None

    # Reader -> author
    login(client, "reader@example.com")
    second = client.post(f"/api/v1/conversations/{cid}/messages",
                         json={"text": "Kitobxondan xabar"}).json()
    assert second["is_read"] is False
    login(client, "author@example.com")
    with client.websocket_connect("/api/v1/ws") as ws:
        assert ws.receive_json()["type"] == "connected"
        assert client.post(f"/api/v1/conversations/{cid}/read").status_code == 200
        event = ws.receive_json()
        assert event["type"] == "read" and second["id"] in event["message_ids"]
    login(client, "reader@example.com")
    second_now = next(m for m in client.get(f"/api/v1/conversations/{cid}/messages").json()
                      if m["id"] == second["id"])
    assert second_now["is_read"] is True and second_now["read_at"] is not None


def test_delete_conversation_per_user(client, book, author):
    """Deleting is independent for each side; a new message reopens it."""
    cid = _reader_author_conversation_id(client, book)

    login(client, "reader@example.com")
    assert client.delete(f"/api/v1/conversations/{cid}").status_code == 200
    assert cid not in [c["id"] for c in client.get("/api/v1/conversations").json()]
    assert client.get(f"/api/v1/conversations/{cid}/messages").status_code == 404

    # The other participant still has the chat.
    login(client, "author@example.com")
    assert cid in [c["id"] for c in client.get("/api/v1/conversations").json()]
    assert client.get(f"/api/v1/conversations/{cid}/messages").status_code == 200

    # A new message reopens it for both sides.
    assert client.post(f"/api/v1/conversations/{cid}/messages",
                       json={"text": "Qaytadan ochaman"}).status_code == 201
    login(client, "reader@example.com")
    assert cid in [c["id"] for c in client.get("/api/v1/conversations").json()]

    # Deleting also works while the user is blocked.
    login(client, "reader@example.com")
    assert client.post(f"/api/v1/users/{author['id']}/block").status_code == 200
    assert client.delete(f"/api/v1/conversations/{cid}").status_code == 200
    assert cid not in [c["id"] for c in client.get("/api/v1/conversations").json()]
    assert client.delete(f"/api/v1/users/{author['id']}/block").status_code == 200


def test_login_by_username(client):
    """Users can log in with either email or username ('kod')."""
    response = client.post("/api/v1/auth/login", json={
        "email": "testreader", "password": "Password123"
    })
    assert response.status_code == 200, response.text
    assert client.get("/api/v1/auth/me").json()["username"] == "testreader"
    login(client, "reader@example.com")


def test_public_profile_does_not_leak_email(client, author):
    """Public profiles must not expose the private email address."""
    response = client.get("/api/v1/users/testauthor")
    assert response.status_code == 200, response.text
    assert "email" not in response.json()["user"]


def test_forgot_password_without_smtp(client):
    """Without SMTP the reset link is returned so recovery still works."""
    response = client.post("/api/v1/auth/forgot-password", json={
        "login": "reader@example.com"
    })
    assert response.status_code == 200, response.text
    body = response.json()
    assert "sozlanmagan" in body["message"].lower()
    assert body["reset_url"] and "reset-password.html?token=" in body["reset_url"]


def test_forgot_password_unknown_account_has_no_link(client):
    """Unknown accounts must not receive a reset link."""
    response = client.post("/api/v1/auth/forgot-password", json={
        "login": "nobody@example.com"
    })
    assert response.status_code == 200, response.text
    assert response.json()["reset_url"] is None


def test_password_reset_via_forgot_password(client):
    """The fallback reset link from /forgot-password actually resets the password."""
    client.post("/api/v1/auth/register", json={
        "username": "forgotuser",
        "email": "forgot@example.com",
        "password": "Password123",
        "full_name": "Forgot User",
    })
    client.post("/api/v1/auth/logout")

    body = client.post("/api/v1/auth/forgot-password", json={
        "login": "forgot@example.com"
    }).json()
    token = body["reset_url"].split("token=", 1)[1]

    reset = client.post("/api/v1/auth/reset-password", json={
        "token": token, "password": "BrandNewPass123"
    })
    assert reset.status_code == 200, reset.text
    assert client.post("/api/v1/auth/login", json={
        "email": "forgot@example.com", "password": "BrandNewPass123"
    }).status_code == 200


def test_password_reset_token_is_single_use(client):
    """A reset token works once and stops working after the password changes."""
    registered = client.post("/api/v1/auth/register", json={
        "username": "resetuser",
        "email": "reset@example.com",
        "password": "Password123",
        "full_name": "Reset User",
    })
    assert registered.status_code == 200, registered.text
    user_id = registered.json()["id"]

    from app.database import SessionLocal
    from app.models import User
    from app.utils.security import create_reset_token

    with SessionLocal() as db:
        user = db.get(User, user_id)
        token = create_reset_token(user.id, user.username, user.hashed_password)

    reset = client.post("/api/v1/auth/reset-password", json={
        "token": token, "password": "NewPassword123"
    })
    assert reset.status_code == 200, reset.text

    reused = client.post("/api/v1/auth/reset-password", json={
        "token": token, "password": "AnotherPassword123"
    })
    assert reused.status_code == 400

    client.post("/api/v1/auth/logout")
    assert client.post("/api/v1/auth/login", json={
        "email": "resetuser", "password": "Password123"
    }).status_code == 401
    assert client.post("/api/v1/auth/login", json={
        "email": "resetuser", "password": "NewPassword123"
    }).status_code == 200

