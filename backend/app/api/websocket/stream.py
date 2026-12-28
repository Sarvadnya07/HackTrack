"""
HackTrack Backend — WebSocket Stream Endpoint
ws://host/ws/stream — Broadcasts live activity events to all connected clients.
Uses Redis pub/sub when available; falls back to simulated broadcasts.
"""

import asyncio
import contextlib
import json
import random
import uuid
from datetime import datetime, timezone
from typing import Set

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.config import settings

router = APIRouter(tags=["websocket"])


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ─── Simulated Activity Generator (Fallback) ──────────────────

_USERS = ["Rohan Joshi", "Snehal Patil", "Vikram Kulkarni", "Neha Shinde", "Pratik P."]
_ACTIONS = ["registered for", "bookmarked", "completed checklist for", "started roadmap for"]
_TARGETS = ["MIT-WPU Hack Summit", "Pune AI Buildathon", "SPPU Digital Hackathon", "PICT Web3 Odyssey"]
_CATEGORIES = ["Web3", "AI", "Systems", "Cloud", "FullStack"]
_AVATARS = [
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80",
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80",
]


def _make_activity_event() -> dict:
    return {
        "id": str(uuid.uuid4()),
        "user": random.choice(_USERS),
        "avatar": random.choice(_AVATARS),
        "action": random.choice(_ACTIONS),
        "target": random.choice(_TARGETS),
        "time": "Just now",
        "category": random.choice(_CATEGORIES),
        "participantsCount": random.randint(100, 800),
        "reactions": random.randint(0, 30),
        "timestamp": _now_iso(),
        "simulated": True,
    }


# ─── Connection Manager ───────────────────────────────────────

class ConnectionManager:
    def __init__(self) -> None:
        self._active: Set[WebSocket] = set()
        self._broadcast_task: asyncio.Task[None] | None = None

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self._active.add(ws)
        if self._broadcast_task is None or self._broadcast_task.done():
            self._broadcast_task = asyncio.create_task(self._broadcast_loop())

    async def disconnect(self, ws: WebSocket) -> None:
        self._active.discard(ws)
        if not self._active and self._broadcast_task is not None and not self._broadcast_task.done():
            self._broadcast_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._broadcast_task
            self._broadcast_task = None

    async def _broadcast_loop(self) -> None:
        while self._active:
            await asyncio.sleep(4.5)
            if self._active:
                await self.broadcast(_make_activity_event())

    async def broadcast(self, data: dict) -> None:
        """Send JSON message to all connected clients."""
        payload = json.dumps(data)
        dead: Set[WebSocket] = set()
        for ws in list(self._active):
            try:
                await ws.send_text(payload)
            except Exception:
                dead.add(ws)
        for ws in dead:
            self._active.discard(ws)

    @property
    def active_count(self) -> int:
        return len(self._active)


manager = ConnectionManager()


# ─── WebSocket Endpoint ───────────────────────────────────────

@router.websocket("/ws/stream")
async def stream_endpoint(ws: WebSocket) -> None:
    """
    Live activity stream WebSocket endpoint.

    Uses a single shared broadcast loop so N connected clients do not trigger
    N duplicate broadcasts per tick.
    """
    origin = ws.headers.get("origin")
    if origin and origin not in settings.ALLOWED_ORIGINS:
        await ws.close(code=1008)
        return

    await manager.connect(ws)
    try:
        # Send initial connection acknowledgment
        await ws.send_json({
            "type": "connected",
            "message": f"Connected to HackTrack demo activity stream. {manager.active_count} viewers online.",
            "simulated": True,
            "timestamp": _now_iso(),
        })

        # Keep connection alive; listen for pings or client disconnect
        while True:
            data = await ws.receive_text()
            try:
                msg = json.loads(data)
            except (json.JSONDecodeError, TypeError):
                await ws.send_json({"type": "error", "message": "Invalid JSON payload", "timestamp": _now_iso()})
                continue
            if isinstance(msg, dict) and msg.get("type") == "ping":
                await ws.send_json({"type": "pong", "timestamp": _now_iso()})

    except WebSocketDisconnect:
        pass
    finally:
        await manager.disconnect(ws)
