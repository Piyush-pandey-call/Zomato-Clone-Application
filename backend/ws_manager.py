"""WebSocket connection manager — broadcast order updates to subscribers."""
import asyncio
import logging
from typing import Dict, Set
from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    def __init__(self):
        # user_id -> set of websockets
        self.user_conns: Dict[str, Set[WebSocket]] = {}
        # order_id -> set of websockets (anonymous order tracking)
        self.order_conns: Dict[str, Set[WebSocket]] = {}
        self._lock = asyncio.Lock()

    async def connect_user(self, user_id: str, ws: WebSocket):
        await ws.accept()
        async with self._lock:
            self.user_conns.setdefault(user_id, set()).add(ws)

    async def connect_order(self, order_id: str, ws: WebSocket):
        await ws.accept()
        async with self._lock:
            self.order_conns.setdefault(order_id, set()).add(ws)

    async def disconnect(self, ws: WebSocket):
        async with self._lock:
            for s in list(self.user_conns.values()):
                s.discard(ws)
            for s in list(self.order_conns.values()):
                s.discard(ws)

    async def push_user(self, user_id: str, payload: dict):
        targets = list(self.user_conns.get(user_id, set()))
        for ws in targets:
            try:
                await ws.send_json(payload)
            except Exception as e:
                logger.warning(f"Failed to send to user {user_id}: {e}")

    async def push_order(self, order_id: str, payload: dict):
        targets = list(self.order_conns.get(order_id, set()))
        for ws in targets:
            try:
                await ws.send_json(payload)
            except Exception as e:
                logger.warning(f"Failed to send to order {order_id}: {e}")


manager = ConnectionManager()
