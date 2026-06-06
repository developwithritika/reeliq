"""
Instagram service: metadata via instaloader.
Audio transcript via yt-dlp + whisper (openai API) as fallback.

Note on follower counts: Instagram's private API is rate-limited.
We fetch what's publicly available; follower_count may be None for
private/restricted accounts.
"""
from __future__ import annotations
import re
import os
import logging
import tempfile
from typing import Optional

import instaloader
import yt_dlp
import openai

from app.models.schemas import VideoMetadata
from app.core.config import settings

logger = logging.getLogger(__name__)

_IL = instaloader.Instaloader(
    download_pictures=False,
    download_videos=False,
    download_video_thumbnails=False,
    compress_json=False,
    quiet=True,
)


def _extract_shortcode(url: str) -> str:
    m = re.search(r"/(?:reel|p)/([A-Za-z0-9_-]+)", url)
    if m:
        return m.group(1)
    raise ValueError(f"Cannot extract Instagram shortcode from: {url}")


async def fetch_instagram_data(url: str, video_id_label: str) -> tuple[VideoMetadata, str]:
    shortcode = _extract_shortcode(url)

    # ── Metadata ─────────────────────────────────────────────────────────────
    try:
        post = instaloader.Post.from_shortcode(_IL.context, shortcode)
        views    = post.video_view_count or 0
        likes    = post.likes or 0
        comments = post.comments or 0
        caption  = post.caption or ""
        hashtags = re.findall(r"#(\w+)", caption)
        creator  = post.owner_username
        title    = caption[:120] if caption else f"Instagram Reel by @{creator}"
        upload_date = post.date_utc.strftime("%Y%m%d") if post.date_utc else None
        thumbnail = post.url
        duration  = getattr(post, "video_duration", None)

        # Follower count (may fail on restricted accounts)
        try:
            profile = instaloader.Profile.from_username(_IL.context, creator)
            follower_count = profile.followers
        except Exception:
            follower_count = None

        engagement = round((likes + comments) / views * 100, 4) if views else 0.0

        meta = VideoMetadata(
            video_id       = video_id_label,
            platform       = "instagram",
            url            = url,
            title          = title,
            creator        = f"@{creator}",
            follower_count = follower_count,
            views          = views,
            likes          = likes,
            comments       = comments,
            hashtags       = hashtags[:10],
            upload_date    = upload_date,
            duration_seconds = int(duration) if duration else None,
            thumbnail_url  = thumbnail,
            engagement_rate = engagement,
        )
    except Exception as exc:
        logger.error("Instagram metadata fetch failed: %s", exc)
        # Fallback stub so the rest of the pipeline doesn't crash
        meta = VideoMetadata(
            video_id=video_id_label,
            platform="instagram",
            url=url,
            title="Instagram Reel",
            creator="unknown",
            engagement_rate=0.0,
        )

    # ── Transcript (audio → Whisper) ─────────────────────────────────────────
    transcript = await _transcribe_instagram(url)
    return meta, transcript


async def _transcribe_instagram(url: str) -> str:
    """Download audio with yt-dlp, transcribe with OpenAI Whisper API."""
    try:
        with tempfile.TemporaryDirectory() as tmpdir:
            audio_path = os.path.join(tmpdir, "audio.mp3")
            ydl_opts = {
                "format": "bestaudio/best",
                "outtmpl": audio_path,
                "quiet": True,
                "postprocessors": [{
                    "key": "FFmpegExtractAudio",
                    "preferredcodec": "mp3",
                    "preferredquality": "64",   # low bitrate → small file → cheaper Whisper
                }],
            }
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                ydl.download([url])

            # Whisper API – ~$0.006/min, far cheaper than AssemblyAI at scale
            client = openai.OpenAI(api_key=settings.OPENAI_API_KEY)
            with open(audio_path, "rb") as f:
                result = client.audio.transcriptions.create(
                    model="whisper-1",
                    file=f,
                    response_format="text",
                )
            return result
    except Exception as exc:
        logger.error("Instagram transcription failed: %s", exc)
        return "[Transcript unavailable – could not download or transcribe audio]"
