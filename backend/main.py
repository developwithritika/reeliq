"""
ReelIQ – FastAPI entry point
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api.routes import ingest, chat, videos

logging.basicConfig(level=settings.LOG_LEVEL)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("🚀  ReelIQ backend starting up")
    yield
    logger.info("🛑  ReelIQ backend shutting down")


app = FastAPI(
    title="ReelIQ API",
    version="1.0.0",
    description="RAG-powered video intelligence platform",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ingest.router, prefix="/api/v1/ingest", tags=["ingest"])
app.include_router(chat.router,   prefix="/api/v1/chat",   tags=["chat"])
app.include_router(videos.router, prefix="/api/v1/videos", tags=["videos"])


@app.get("/health")
async def health():
    return {"status": "ok", "service": "reeliq"}
