"""
In-process session store.

Keeps VideoMetadata for active sessions so the chat endpoint
can pass metadata_a / metadata_b to the RAG chain without
re-fetching from the DB.

At scale (>1 server instance), replace with Redis:
  - redis.set(session_id, json.dumps(session_data), ex=86400)
  - Adds ~$0.01/hr per instance, negligible vs compute cost.
"""
from __future__ import annotations
from typing import Dict, Optional
from app.models.schemas import VideoMetadata

_store: Dict[str, dict] = {}   # session_id → {"a": VideoMetadata, "b": VideoMetadata}


def save_session(session_id: str, meta_a: VideoMetadata, meta_b: VideoMetadata) -> None:
    _store[session_id] = {
        "a": meta_a.model_dump(),
        "b": meta_b.model_dump(),
    }


def get_session(session_id: str) -> Optional[dict]:
    return _store.get(session_id)


def delete_session(session_id: str) -> None:
    _store.pop(session_id, None)
