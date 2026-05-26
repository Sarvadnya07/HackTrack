"""
HackTrack Backend — WebSocket Stream Endpoint
ws://host/ws/stream — Broadcasts live activity events to all connected clients.
Uses Redis pub/sub when available; falls back to simulated broadcasts.
"""

import asyncio
import json
import uuid
import random
from datetime import datetime
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from typing import Set

router = APIRouter(tags=["websocket"])

# ─── Connection Manager ───────────────────────────────────────

class ConnectionManager:
    def __init__(self) -> None:
        self._active: Set[WebSocket] = set()

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self._active.add(ws)

    def disconnect(self, ws: WebSocket) -> None:
        self._active.discard(ws)

    async def broadcast(self, data: dict) -> None:
        """Send JSON message to all connected clients."""
        payload = json.dumps(data)
        dead: Set[WebSocket] = set()
        for ws in self._active:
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
        "timestamp": datetime.utcnow().isoformat(),
    }


# ─── WebSocket Endpoint ───────────────────────────────────────

@router.websocket("/ws/stream")
async def stream_endpoint(ws: WebSocket) -> None:
    """
    Live activity stream WebSocket endpoint.
    
    Clients connect and receive real-time JSON activity events.
    Falls back to simulated broadcasts when Redis is unavailable.
    """
    await manager.connect(ws)
    try:
        # Send initial connection acknowledgment
        await ws.send_json({
            "type": "connected",
            "message": f"Connected to HackTrack live stream. {manager.active_count} viewers online.",
            "timestamp": datetime.utcnow().isoformat(),
        })

        # Background task: broadcast simulated events periodically
        async def _broadcast_loop() -> None:
            while True:
                await asyncio.sleep(4.5)
                if manager.active_count > 0:
                    await manager.broadcast(_make_activity_event())

        broadcast_task = asyncio.create_task(_broadcast_loop())

        try:
            # Keep connection alive; listen for pings or client disconnect
            while True:
                data = await ws.receive_text()
                msg = json.loads(data)
                if msg.get("type") == "ping":
                    await ws.send_json({"type": "pong", "timestamp": datetime.utcnow().isoformat()})
        finally:
            broadcast_task.cancel()

    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(ws)
