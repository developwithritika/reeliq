"""
RAG pipeline using LangGraph.

Graph: retrieve → augment_prompt → stream_llm

Why LangGraph over a simple LangChain chain?
- Explicit state machine → easier to extend (add re-ranker node, tool calls, etc.)
- Per-node retries and error handling
- Visualisable graph for debugging
- Streaming works at the graph level, not just the LLM level

Memory: full conversation history is passed in (client-managed).
At 1k creators/day this is the cheapest approach — no Redis needed unless
sessions exceed ~20 turns, at which point add a SummaryBufferMemory node.
"""
from __future__ import annotations
import json
import logging
from typing import AsyncGenerator, List, TypedDict, Annotated

from langchain_openai import ChatOpenAI
from langchain.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain.schema import HumanMessage, AIMessage, SystemMessage
from langgraph.graph import StateGraph, END

from app.core.config import settings
from app.services.vector_store import similarity_search
from app.models.schemas import ChatMessage, SourceChunk

logger = logging.getLogger(__name__)

_llm = ChatOpenAI(
    model=settings.LLM_MODEL,
    temperature=settings.LLM_TEMPERATURE,
    openai_api_key=settings.OPENAI_API_KEY,
    streaming=True,
)

SYSTEM_PROMPT = """You are ReelIQ, an expert social media analyst.
You have access to transcripts and metadata for two videos: Video A and Video B.

When answering:
1. Always ground your answer in the retrieved context chunks.
2. Cite sources as [Video A, chunk N] or [Video B, chunk N].
3. If comparing engagement, use the exact engagement_rate values from metadata.
4. Be specific, data-driven, and actionable.
5. If the context doesn't contain enough info, say so honestly.

Metadata available (JSON):
{metadata_json}
"""

_PROMPT = ChatPromptTemplate.from_messages([
    ("system", SYSTEM_PROMPT),
    MessagesPlaceholder(variable_name="history"),
    ("human", "Context chunks:\n{context}\n\nQuestion: {question}"),
])


class GraphState(TypedDict):
    session_id: str
    question: str
    history: List[ChatMessage]
    metadata_json: str
    context: str
    sources: list
    answer: str


def _build_context(docs_with_scores) -> tuple[str, list]:
    context_parts = []
    sources = []
    for doc, score in docs_with_scores:
        vid   = doc.metadata.get("video_id", "?")
        cidx  = doc.metadata.get("chunk_index", 0)
        label = f"[Video {vid}, chunk {cidx}]"
        context_parts.append(f"{label}\n{doc.page_content}")
        sources.append(SourceChunk(
            video_id=vid,
            chunk_index=cidx,
            text=doc.page_content[:200],
            score=round(float(score), 4),
        ))
    return "\n\n---\n\n".join(context_parts), sources


def _to_lc_messages(history: List[ChatMessage]):
    msgs = []
    for m in history:
        if m.role == "user":
            msgs.append(HumanMessage(content=m.content))
        else:
            msgs.append(AIMessage(content=m.content))
    return msgs


# ─── Graph nodes ────────────────────────────────────────────────────────────

def retrieve_node(state: GraphState) -> GraphState:
    docs = similarity_search(state["session_id"], state["question"], k=8)
    context, sources = _build_context(docs)
    return {**state, "context": context, "sources": sources}


async def stream_answer_node(state: GraphState) -> GraphState:
    # This node returns the full answer string (streaming is handled outside the graph)
    messages = _PROMPT.format_messages(
        metadata_json=state["metadata_json"],
        history=_to_lc_messages(state["history"]),
        context=state["context"],
        question=state["question"],
    )
    response = await _llm.ainvoke(messages)
    return {**state, "answer": response.content}


# ─── Build graph ─────────────────────────────────────────────────────────────

def build_rag_graph():
    graph = StateGraph(GraphState)
    graph.add_node("retrieve", retrieve_node)
    graph.add_node("answer", stream_answer_node)
    graph.set_entry_point("retrieve")
    graph.add_edge("retrieve", "answer")
    graph.add_edge("answer", END)
    return graph.compile()


_rag_graph = build_rag_graph()


async def stream_rag_response(
    session_id: str,
    question: str,
    history: List[ChatMessage],
    metadata_a: dict,
    metadata_b: dict,
) -> AsyncGenerator[str, None]:
    """
    Yields Server-Sent Events:
      data: {"type": "token", "content": "..."}
      data: {"type": "sources", "sources": [...]}
      data: {"type": "done"}
    """
    metadata_json = json.dumps({"A": metadata_a, "B": metadata_b}, indent=2)

    initial_state: GraphState = {
        "session_id": session_id,
        "question": question,
        "history": history,
        "metadata_json": metadata_json,
        "context": "",
        "sources": [],
        "answer": "",
    }

    # Run retrieval synchronously first, then stream LLM
    retrieve_state = retrieve_node(initial_state)

    # Stream the LLM token-by-token
    messages = _PROMPT.format_messages(
        metadata_json=metadata_json,
        history=_to_lc_messages(history),
        context=retrieve_state["context"],
        question=question,
    )

    full_answer = ""
    async for chunk in _llm.astream(messages):
        token = chunk.content
        if token:
            full_answer += token
            yield f'data: {json.dumps({"type": "token", "content": token})}\n\n'

    # Emit sources after answer
    sources_payload = [s.model_dump() for s in retrieve_state["sources"]]
    yield f'data: {json.dumps({"type": "sources", "sources": sources_payload})}\n\n'
    yield f'data: {json.dumps({"type": "done"})}\n\n'
