from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.database import SessionLocal, get_db
from app.models import Message, User
from app.routes.deps import get_current_user
from app.schemas.common import MessageResponse
from app.schemas.message import (
    ConversationOut,
    ConversationStartIn,
    MessageIn,
    MessageOut,
)
from app.services import chat_service
from app.services.connection_manager import manager
from app.utils.security import decode_access_token
from app.services.auth_service import COOKIE_NAME

router = APIRouter(tags=["chat"])


@router.get("/conversations", response_model=list[ConversationOut])
def conversations(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return chat_service.list_conversations(db, user)


@router.post("/conversations", response_model=ConversationOut, status_code=201)
def start_conversation(data: ConversationStartIn, db: Session = Depends(get_db),
                       user: User = Depends(get_current_user)):
    conversation = chat_service.get_or_create_conversation(db, data.book_id, user)
    if data.message.strip():
        chat_service.create_message(db, conversation, user, data.message)
    return chat_service.conversation_to_out(db, conversation, user)


@router.get("/conversations/{conversation_id}/messages", response_model=list[MessageOut])
def messages(conversation_id: int, db: Session = Depends(get_db),
             user: User = Depends(get_current_user)):
    conversation = chat_service.get_conversation(db, conversation_id, user)
    return chat_service.list_messages(db, conversation)


@router.post("/conversations/{conversation_id}/messages", response_model=MessageOut, status_code=201)
def send_message(conversation_id: int, data: MessageIn, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    conversation = chat_service.get_conversation(db, conversation_id, user)
    return chat_service.create_message(db, conversation, user, data.text)


@router.post("/conversations/{conversation_id}/read", response_model=MessageResponse)
def mark_read(conversation_id: int, db: Session = Depends(get_db),
              user: User = Depends(get_current_user)):
    conversation = chat_service.get_conversation(db, conversation_id, user)
    db.execute(
        update(Message)
        .where(Message.conversation_id == conversation.id, Message.sender_id != user.id)
        .values(is_read=True)
    )
    db.commit()
    return {"message": "O'qilgan deb belgilandi"}


@router.websocket("/ws")
async def websocket_chat(websocket: WebSocket, token: str | None = None):
    token = token or websocket.cookies.get(COOKIE_NAME)
    payload = decode_access_token(token) if token else None
    if not payload or not payload.get("sub"):
        await websocket.close(code=1008, reason="Avtorizatsiya talab qilinadi")
        return

    with SessionLocal() as db:
        user = db.get(User, int(payload["sub"]))
        if not user or not user.is_active:
            await websocket.close(code=1008, reason="Foydalanuvchi topilmadi")
            return
        await manager.connect(user.id, websocket)
        try:
            await websocket.send_json({"type": "connected", "user_id": user.id})
            while True:
                data = await websocket.receive_json()
                if data.get("type") == "message":
                    try:
                        conversation_id = int(data.get("conversation_id"))
                    except (TypeError, ValueError):
                        await websocket.send_json({"type": "error", "detail": "Noto'g'ri suhbat"})
                        continue
                    conversation = chat_service.get_conversation(db, conversation_id, user)
                    message = chat_service.create_message(db, conversation, user, data.get("text", ""))
                    await manager.send_to_user(user.id, {
                        "type": "message_sent",
                        "conversation_id": conversation.id,
                        "message": message.model_dump(mode="json"),
                    })
                elif data.get("type") == "ping":
                    await websocket.send_json({"type": "pong"})
        except WebSocketDisconnect:
            pass
        except Exception as exc:  # keep socket alive-friendly, report error
            try:
                await websocket.send_json({"type": "error", "detail": str(exc)})
            except Exception:
                pass
        finally:
            manager.disconnect(user.id, websocket)
