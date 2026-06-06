from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # LLM
    OPENAI_API_KEY: str = ""

    # Vector DB
    CHROMA_PERSIST_DIR: str = "./chroma_db"
    CHROMA_COLLECTION: str = "reeliq_chunks"

    # Embedding model – text-embedding-3-small is ~5× cheaper than ada-002
    # with comparable retrieval quality (best cost/quality tradeoff at scale)
    EMBEDDING_MODEL: str = "text-embedding-3-small"
    EMBEDDING_DIMENSIONS: int = 1536

    # LLM
    LLM_MODEL: str = "gpt-4o-mini"   # cheapest GPT-4-class; swap to gpt-4o for max quality
    LLM_TEMPERATURE: float = 0.2

    # Chunking
    CHUNK_SIZE: int = 400             # ~400 tokens → dense semantic units without losing context
    CHUNK_OVERLAP: int = 60           # 15% overlap preserves cross-chunk continuity

    # App
    ENVIRONMENT: str = "development"
    LOG_LEVEL: str = "INFO"
    CORS_ORIGINS: List[str] = ["http://localhost:3000"]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
