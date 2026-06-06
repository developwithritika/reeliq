# ReelIQ — Video Intelligence Platform

A full-stack RAG chatbot that ingests a YouTube video and an Instagram Reel, chunks and embeds their transcripts into a vector database, then lets a creator ask natural-language questions about both — with streaming responses, source citations, and cross-turn memory.

---

## What it does

1. **Paste two URLs** — one YouTube, one Instagram Reel.
2. The backend fetches metadata (views, likes, comments, follower count, hashtags, upload date, duration) and transcripts in parallel.
3. It computes `engagement_rate = (likes + comments) / views × 100` for each video.
4. Transcripts are chunked (400 tokens, 60 overlap) and embedded with `text-embedding-3-small`, then stored in ChromaDB tagged with `video_id` (A or B) and `session_id`.
5. A LangGraph RAG chain retrieves the top-8 relevant chunks and streams a GPT-4o-mini answer token-by-token over SSE.
6. The frontend renders side-by-side video cards + a chat panel with collapsible source citations.

---

## Architecture

```
Browser (React + Vite)
   │  POST /api/v1/ingest   →  FastAPI
   │  POST /api/v1/chat/stream (SSE)
   │
FastAPI
   ├── ingest route
   │     ├── youtube_service  (yt-dlp + youtube-transcript-api)
   │     ├── instagram_service (instaloader + yt-dlp + Whisper)
   │     └── vector_store.embed_and_store (LangChain + ChromaDB)
   │
   └── chat route (SSE)
         └── rag_chain.stream_rag_response
               ├── similarity_search (ChromaDB, k=8)
               └── ChatOpenAI (gpt-4o-mini, streaming=True)
```

**Why these choices:**

| Decision | Reasoning |
|---|---|
| **ChromaDB** | Zero infra cost, persists to disk, embedded in-process. At 1k creators/day, total vector writes ≈ 200k chunks/day — well within Chroma's embedded limits. At 10k/day, swap to Qdrant Cloud (~$25/mo). |
| **text-embedding-3-small** | ~5× cheaper than ada-002 (≈$0.00002/1k tokens vs $0.0001), near-identical MTEB scores for retrieval tasks. |
| **gpt-4o-mini** | ~15× cheaper than gpt-4o with 90%+ quality for structured reasoning tasks like this. Reserved for the LLM call — the expensive part. |
| **LangGraph over a plain chain** | Explicit state machine makes it trivial to add a re-ranker node, tool-calling, or human-in-the-loop without rewriting plumbing. |
| **400-token chunks, 60 overlap** | Dense enough to preserve semantic meaning; small enough to avoid the "lost in the middle" problem in LLM context. 60-token overlap (15%) keeps continuity across chunk boundaries without doubling storage. |
| **SSE over WebSocket** | Simpler, stateless, HTTP-native. WebSocket adds connection management overhead that isn't justified for one-directional streaming. |
| **In-process session store** | Simplest thing that works. At multi-instance scale, swap for Redis with a 24h TTL — adds ~$0.01/hr. |

---

## Cost estimate at 1,000 creators/day

Assuming avg 10-min video, ~1,500 words transcript each:

| Operation | Cost per session | Daily (1k sessions) |
|---|---|---|
| Embeddings (2 transcripts) | ~$0.0006 | ~$0.60 |
| Whisper transcription (Instagram, 10min) | ~$0.06 | ~$60 |
| GPT-4o-mini (avg 5 questions, 1k tokens each) | ~$0.004 | ~$4 |
| ChromaDB | $0 (embedded) | $0 |
| **Total** | **~$0.065/session** | **~$65/day** |

To cut costs further: cache transcripts by video ID so re-ingesting the same video is free; batch embed with `text-embedding-3-small` at 2048 inputs per request.

---

## Local setup

### Prerequisites
- Python 3.11+
- Node.js 18+
- ffmpeg (for Instagram audio extraction): `brew install ffmpeg` / `apt install ffmpeg`

### Backend

```bash
cd backend
cp .env.example .env
# Fill in OPENAI_API_KEY

python -m venv venv
source venv/bin/activate
pip install -r requirements.txt

uvicorn main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
# Opens at http://localhost:3000
```

---

## API reference

### `POST /api/v1/ingest`

```json
{
  "youtube_url": "https://youtube.com/watch?v=...",
  "instagram_url": "https://www.instagram.com/reel/..."
}
```

Returns `{ session_id, video_a, video_b, chunks_stored }`.

### `POST /api/v1/chat/stream`

```json
{
  "session_id": "...",
  "message": "Why did Video A get more engagement?",
  "history": []
}
```

Server-sent events:
```
data: {"type": "token", "content": "Video A..."}
data: {"type": "sources", "sources": [...]}
data: {"type": "done"}
```

---

## What breaks at 10,000 users

1. **ChromaDB** — embedded Chroma is single-process. At 10k/day, move to Qdrant Cloud or Pinecone Serverless (both ~$0.08/1M vectors/month).
2. **In-process session store** — replace with Redis; sessions survive pod restarts.
3. **Whisper API rate limits** — parallelize with a queue (Celery + Redis) rather than blocking the ingest endpoint. Return a `job_id` and poll.
4. **Instagram rate limits** — instaloader gets blocked aggressively. At scale, use a residential proxy pool or switch to a third-party Instagram data API.

---

## Repo structure

```
reeliq/
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   ├── .env.example
│   └── app/
│       ├── api/routes/       # ingest.py, chat.py, videos.py
│       ├── core/config.py    # pydantic-settings
│       ├── models/schemas.py # pydantic models
│       └── services/
│           ├── youtube_service.py
│           ├── instagram_service.py
│           ├── vector_store.py   # ChromaDB + LangChain
│           ├── rag_chain.py      # LangGraph RAG pipeline
│           └── session_store.py
└── frontend/
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── components/
        │   ├── IngestForm.jsx
        │   ├── VideoCard.jsx
        │   └── ChatPanel.jsx
        └── lib/api.js
```
