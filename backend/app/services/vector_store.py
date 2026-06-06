"""
Vector store service.

Why ChromaDB?
- Zero infra cost (embedded, no separate server needed)
- Persists to disk – survives restarts
- LangChain-native integration
- At 1,000 creators/day scale: switch to Qdrant Cloud or Pinecone
  (both have free tiers, pay-as-you-go after)

Chunk strategy:
- 400 tokens, 60 overlap — dense enough to be semantically meaningful,
  small enough to avoid the "lost in the middle" attention problem.
- Every chunk is tagged: video_id (A|B), session_id, chunk_index
  so retrieval can filter by video and citations are precise.
"""
from __future__ import annotations
import logging
from typing import List

from langchain_openai import OpenAIEmbeddings
from langchain_chroma import Chroma
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain.docstore.document import Document

from app.core.config import settings

logger = logging.getLogger(__name__)

_embeddings = OpenAIEmbeddings(
    model=settings.EMBEDDING_MODEL,
    openai_api_key=settings.OPENAI_API_KEY,
    dimensions=settings.EMBEDDING_DIMENSIONS,
)

_splitter = RecursiveCharacterTextSplitter(
    chunk_size=settings.CHUNK_SIZE,
    chunk_overlap=settings.CHUNK_OVERLAP,
    separators=["\n\n", "\n", ". ", " ", ""],
)


def get_vectorstore(session_id: str) -> Chroma:
    """Each session gets its own ChromaDB collection — isolated context."""
    return Chroma(
        collection_name=f"reeliq_{session_id}",
        embedding_function=_embeddings,
        persist_directory=settings.CHROMA_PERSIST_DIR,
    )


async def embed_and_store(
    session_id: str,
    video_id: str,
    transcript: str,
    metadata: dict,
) -> int:
    """
    Chunk transcript, attach metadata, upsert into Chroma.
    Returns number of chunks stored.
    """
    chunks = _splitter.split_text(transcript)
    docs: List[Document] = []

    for i, chunk in enumerate(chunks):
        doc_meta = {
            **metadata,
            "video_id": video_id,
            "session_id": session_id,
            "chunk_index": i,
            "total_chunks": len(chunks),
        }
        docs.append(Document(page_content=chunk, metadata=doc_meta))

    vs = get_vectorstore(session_id)
    vs.add_documents(docs)
    logger.info("Stored %d chunks for video %s (session %s)", len(docs), video_id, session_id)
    return len(docs)


def similarity_search(
    session_id: str,
    query: str,
    k: int = 6,
    video_id_filter: str | None = None,
) -> list[Document]:
    vs = get_vectorstore(session_id)

    where = {"video_id": video_id_filter} if video_id_filter else None
    results = vs.similarity_search_with_score(
        query,
        k=k,
        filter=where,
    )
    return results   # list of (Document, score)
