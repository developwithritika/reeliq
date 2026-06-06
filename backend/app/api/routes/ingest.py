"""
POST /api/v1/ingest

Accepts YouTube + Instagram URLs, fetches metadata + transcripts,
chunks + embeds into ChromaDB, returns session_id + video cards.
"""
import uuid
import logging
import asyncio
from fastapi import APIRouter, HTTPException

from app.models.schemas import IngestRequest, IngestResponse
from app.services.youtube_service import fetch_youtube_data
from app.services.instagram_service import fetch_instagram_data
from app.services.vector_store import embed_and_store
from app.services.session_store import save_session

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("", response_model=IngestResponse)
async def ingest_videos(req: IngestRequest):
    session_id = str(uuid.uuid4())
    logger.info("Ingesting session %s", session_id)

    try:
        # Fetch both in parallel — cuts wall time roughly in half
        (meta_a, transcript_a), (meta_b, transcript_b) = await asyncio.gather(
            fetch_youtube_data(req.youtube_url,   video_id_label="A"),
            fetch_instagram_data(req.instagram_url, video_id_label="B"),
        )
    except Exception as exc:
        logger.exception("Fetch failed")
        raise HTTPException(status_code=422, detail=str(exc))

    # Build flat metadata dicts for ChromaDB (no nested objects)
    flat_a = {
        "platform": meta_a.platform,
        "title": meta_a.title,
        "creator": meta_a.creator,
        "views": meta_a.views,
        "likes": meta_a.likes,
        "comments": meta_a.comments,
        "engagement_rate": meta_a.engagement_rate,
        "follower_count": meta_a.follower_count or 0,
        "upload_date": meta_a.upload_date or "",
        "duration_seconds": meta_a.duration_seconds or 0,
        "hashtags": ", ".join(meta_a.hashtags),
    }
    flat_b = {**flat_a,
        "platform": meta_b.platform,
        "title": meta_b.title,
        "creator": meta_b.creator,
        "views": meta_b.views,
        "likes": meta_b.likes,
        "comments": meta_b.comments,
        "engagement_rate": meta_b.engagement_rate,
        "follower_count": meta_b.follower_count or 0,
        "upload_date": meta_b.upload_date or "",
        "duration_seconds": meta_b.duration_seconds or 0,
        "hashtags": ", ".join(meta_b.hashtags),
    }

    # Embed both transcripts in parallel
    chunks_a, chunks_b = await asyncio.gather(
        embed_and_store(session_id, "A", transcript_a, flat_a),
        embed_and_store(session_id, "B", transcript_b, flat_b),
    )

    save_session(session_id, meta_a, meta_b)

    return IngestResponse(
        session_id=session_id,
        video_a=meta_a,
        video_b=meta_b,
        chunks_stored=chunks_a + chunks_b,
    )
