"""
POST /api/v1/chat/stream

SSE endpoint: streams tokens, then sources, then done signal.
"""
import logging
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from app.models.schemas import ChatRequest
from app.services.rag_chain import stream_rag_response
from app.services.session_store import get_session

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/stream")
async def chat_stream(req: ChatRequest):
    session = get_session(req.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found. Please ingest videos first.")

    async def event_generator():
        async for chunk in stream_rag_response(
            session_id=req.session_id,
            question=req.message,
            history=req.history,
            metadata_a=session["a"],
            metadata_b=session["b"],
        ):
            yield chunk

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
