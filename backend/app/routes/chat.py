from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.database import SessionLocal, get_db
from app.models import User
from app.routes.deps import get_current_user
from app.schemas.common import MessageResponse
from app.schemas.message import (
    ConversationOut,
    ConversationStartIn,
    MessageIn,
    MessageOut,
)
from app.services import chat_service, presence_service
from app.services.connection_manager import manager
from app.utils.security import decode_access_token
from app.services.auth_service import COOKIE_NAME

router = APIRouter(tags=["chat"])


async def _announce_read(conversation_id: int, user_id: int, result: dict) -> None:
    """Tell the sender (and the reader's other devices) that messages were read."""
    payload = {
        "type": "read",
        "conversation_id": conversation_id,
        "read_by": user_id,
        "message_ids": result["message_ids"],
        "read_at": result["read_at"].isoformat(),
    }
    await manager.broadcast(result["sender_ids"] + [user_id], payload)


@router.get("/conversations", response_model=list[ConversationOut])
def conversations(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return chat_service.list_conversations(db, user)


@router.post("/conversations", response_model=ConversationOut, status_code=201)
async def start_conversation(data: ConversationStartIn, db: Session = Depends(get_db),
                             user: User = Depends(get_current_user)):
    conversation = chat_service.get_or_create_conversation(db, data.book_id, user)
    if data.message.strip():
        await chat_service.create_message(db, conversation, user, data.message)
    return chat_service.conversation_to_out(db, conversation, user)


@router.get("/conversations/{conversation_id}/messages", response_model=list[MessageOut])
def messages(conversation_id: int, db: Session = Depends(get_db),
             user: User = Depends(get_current_user)):
    conversation = chat_service.get_conversation(db, conversation_id, user)
    return chat_service.list_messages(db, conversation)


@router.post("/conversations/{conversation_id}/messages", response_model=MessageOut, status_code=201)
async def send_message(conversation_id: int, data: MessageIn, db: Session = Depends(get_db),
                       user: User = Depends(get_current_user)):
    conversation = chat_service.get_conversation(db, conversation_id, user)
    return await chat_service.create_message(db, conversation, user, data.text)


@router.post("/conversations/{conversation_id}/read", response_model=MessageResponse)
async def mark_read(conversation_id: int, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    conversation = chat_service.get_conversation(db, conversation_id, user)
    result = await chat_service.mark_read(db, conversation, user)
    await _announce_read(conversation.id, user.id, result)
    return {"message": "O'qilgan deb belgilandi"}


@router.delete("/conversations/{conversation_id}", response_model=MessageResponse)
def delete_conversation(conversation_id: int, db: Session = Depends(get_db),
                        user: User = Depends(get_current_user)):
    """Delete the chat for me only (works blocked or unblocked)."""
    conversation = chat_service.get_conversation(db, conversation_id, user)
    chat_service.delete_conversation(db, conversation, user)
    return {"message": "Suhbat o'chirildi"}


@router.websocket("/ws")
async def websocket_chat(websocket: WebSocket, token: str | None = None):
    token = token or websocket.cookies.get(COOKIE_NAME)
    payload = decode_access_token(token) if token else None
    if not payload or not payload.get("sub"):
        await websocket.close(code=1008, reason="Avtorizatsiya talab qilinadi")
        return

    with SessionLocal() as db:
        try:
            user_id = int(payload["sub"])
        except (TypeError, ValueError):
            await websocket.close(code=1008, reason="Avtorizatsiya talab qilinadi")
            return
        user = db.get(User, user_id)
        if not user or not user.is_active:
            await websocket.close(code=1008, reason="Foydalanuvchi topilmadi")
            return

        await manager.connect(user.id, websocket)
        presence_service.touch(db, user)
        try:
            await websocket.send_json({"type": "connected", "user_id": user.id})
            await presence_service.announce(user.id, True, presence_service.as_utc(user.last_seen))
            while True:
                data = await websocket.receive_json()
                kind = data.get("type")
                if kind == "message":
                    try:
                        conversation_id = int(data.get("conversation_id"))
                    except (TypeError, ValueError):
                        await websocket.send_json({"type": "error", "detail": "Noto'g'ri suhbat"})
                        continue
                    try:
                        conversation = chat_service.get_conversation(db, conversation_id, user)
                        await chat_service.create_message(db, conversation, user, data.get("text", ""))
                    except Exception as exc:
                        detail = getattr(exc, "detail", str(exc))
                        await websocket.send_json({"type": "error", "detail": detail})
                elif kind == "read":
                    try:
                        conversation_id = int(data.get("conversation_id"))
                        conversation = chat_service.get_conversation(db, conversation_id, user)
                        result = await chat_service.mark_read(db, conversation, user)
                        await _announce_read(conversation.id, user.id, result)
                    except Exception as exc:
                        detail = getattr(exc, "detail", str(exc))
                        await websocket.send_json({"type": "error", "detail": detail})
                elif kind == "ping":
                    presence_service.touch(db, user)
                    await websocket.send_json({"type": "pong"})
        except WebSocketDisconnect:
            pass
        except Exception as exc:
            try:
                await websocket.send_json({"type": "error", "detail": str(exc)})
            except Exception:
                pass
        finally:
            manager.disconnect(user.id, websocket)
            if not manager.is_online(user.id):
                last_seen = presence_service.mark_offline(db, user)
                await presence_service.announce(user.id, False, last_seen)
