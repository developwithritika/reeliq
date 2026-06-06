"""
YouTube service: transcript via youtube-transcript-api,
metadata via yt-dlp (no API key required).
"""
from __future__ import annotations
import re
import logging
from typing import Optional

import yt_dlp
from youtube_transcript_api import YouTubeTranscriptApi
from youtube_transcript_api._errors import TranscriptsDisabled, NoTranscriptFound

from app.models.schemas import VideoMetadata

logger = logging.getLogger(__name__)

_YDL_OPTS = {
    "quiet": True,
    "skip_download": True,
    "no_warnings": True,
}


def _extract_video_id(url: str) -> str:
    patterns = [
        r"(?:v=|youtu\.be/)([A-Za-z0-9_-]{11})",
        r"shorts/([A-Za-z0-9_-]{11})",
    ]
    for p in patterns:
        m = re.search(p, url)
        if m:
            return m.group(1)
    raise ValueError(f"Cannot extract YouTube video ID from: {url}")


async def fetch_youtube_data(url: str, video_id_label: str) -> tuple[VideoMetadata, str]:
    """
    Returns (VideoMetadata, transcript_text)
    """
    vid = _extract_video_id(url)

    # ── Metadata via yt-dlp ──────────────────────────────────────────────────
    with yt_dlp.YoutubeDL(_YDL_OPTS) as ydl:
        info = ydl.extract_info(url, download=False)

    views     = info.get("view_count") or 0
    likes     = info.get("like_count") or 0
    comments  = info.get("comment_count") or 0
    hashtags  = [t["term"] for t in (info.get("tags") or []) if isinstance(t, dict)]
    if not hashtags:
        hashtags = info.get("tags") or []

    engagement = round((likes + comments) / views * 100, 4) if views else 0.0

    meta = VideoMetadata(
        video_id      = video_id_label,
        platform      = "youtube",
        url           = url,
        title         = info.get("title", ""),
        creator       = info.get("uploader", "") or info.get("channel", ""),
        follower_count= info.get("channel_follower_count"),
        views         = views,
        likes         = likes,
        comments      = comments,
        hashtags      = hashtags[:10],
        upload_date   = info.get("upload_date"),
        duration_seconds = info.get("duration"),
        thumbnail_url = info.get("thumbnail"),
        engagement_rate = engagement,
    )

    # ── Transcript ───────────────────────────────────────────────────────────
    transcript_text = _get_transcript(vid)

    return meta, transcript_text


def _get_transcript(vid: str) -> str:
    try:
        segments = YouTubeTranscriptApi.get_transcript(vid)
        return " ".join(s["text"] for s in segments)
    except (TranscriptsDisabled, NoTranscriptFound):
        logger.warning("No auto-caption for %s — attempting translated transcript", vid)

    try:
        tl = YouTubeTranscriptApi.list_transcripts(vid)
        t  = tl.find_generated_transcript(["en", "en-US"])
        segments = t.fetch()
        return " ".join(s["text"] for s in segments)
    except Exception as exc:
        logger.error("Transcript fetch failed for %s: %s", vid, exc)
        return "[Transcript unavailable – video may be private or have captions disabled]"
