from __future__ import annotations
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, HttpUrl, Field


# ─── Ingest ──────────────────────────────────────────────────────────────────

class IngestRequest(BaseModel):
    youtube_url: str = Field(..., description="YouTube video URL")
    instagram_url: str = Field(..., description="Instagram Reel URL")


class VideoMetadata(BaseModel):
    video_id: str               # "A" or "B"
    platform: str               # "youtube" | "instagram"
    url: str
    title: str
    creator: str
    follower_count: Optional[int] = None
    views: int = 0
    likes: int = 0
    comments: int = 0
    hashtags: List[str] = []
    upload_date: Optional[str] = None
    duration_seconds: Optional[int] = None
    thumbnail_url: Optional[str] = None
    engagement_rate: float = 0.0   # computed: (likes+comments)/views*100


class IngestResponse(BaseModel):
    session_id: str
    video_a: VideoMetadata
    video_b: VideoMetadata
    chunks_stored: int


# ─── Chat ────────────────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    role: str   # "user" | "assistant"
    content: str


class ChatRequest(BaseModel):
    session_id: str
    message: str
    history: List[ChatMessage] = []


class SourceChunk(BaseModel):
    video_id: str
    chunk_index: int
    text: str
    score: float


class ChatResponse(BaseModel):
    answer: str
    sources: List[SourceChunk] = []
