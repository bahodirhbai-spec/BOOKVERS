from collections import defaultdict

from fastapi import WebSocket


class ConnectionManager:
    """Tracks active WebSocket connections per user id."""

    def __init__(self):
        self.active: dict[int, set[WebSocket]] = defaultdict(set)

    def is_online(self, user_id: int) -> bool:
        """A user is online while they have at least one live chat socket."""
        return bool(self.active.get(user_id))

    def online_ids(self) -> list[int]:
        return list(self.active.keys())

    async def connect(self, user_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active[user_id].add(websocket)

    def disconnect(self, user_id: int, websocket: WebSocket) -> None:
        self.active[user_id].discard(websocket)
        if not self.active[user_id]:
            self.active.pop(user_id, None)

    async def send_to_user(self, user_id: int, payload: dict) -> None:
        for socket in list(self.active.get(user_id, set())):
            try:
                await socket.send_json(payload)
            except Exception:
                self.disconnect(user_id, socket)

    async def broadcast(self, user_ids: list[int], payload: dict) -> None:
        for user_id in set(user_ids):
            await self.send_to_user(user_id, payload)

    async def broadcast_all(self, payload: dict, exclude_user_id: int | None = None) -> None:
        ids = [uid for uid in self.online_ids() if uid != exclude_user_id]
        await self.broadcast(ids, payload)


manager = ConnectionManager()
