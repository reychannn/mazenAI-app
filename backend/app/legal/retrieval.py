"""Vector-retrieval layer for the Legal & Regulation Agent.

Design constraint: this module MUST import cleanly even when the ``pinecone`` and
``voyageai`` packages are not installed and no API keys are configured. All
provider imports and client construction happen lazily *inside* functions. The
pure-Python :func:`keyword_fallback` gives the agent a working, testable
retrieval path with no external dependencies, and :func:`retrieve` transparently
falls back to it when keys are missing or a provider call fails.

Embedding model: Voyage AI ``voyage-law-2`` (legal-domain embeddings).
Vector store: Pinecone index named by ``settings.pinecone_index``.
"""
from __future__ import annotations

import re
from typing import Any

from ..config import get_settings
from .corpus import STARTER_CORPUS

# Voyage embedding dimension for voyage-law-2.
_EMBED_MODEL = "voyage-law-2"

# Metadata fields copied onto each Pinecone vector.
_METADATA_FIELDS = ("citation", "source_url", "law_type", "effective_date", "title")

# Very small English stop-word set for the deterministic keyword fallback.
_STOPWORDS = frozenset(
    {
        "a", "an", "and", "are", "as", "at", "be", "buy", "by", "can", "do",
        "does", "for", "from", "have", "how", "i", "if", "in", "into", "is",
        "it", "its", "me", "my", "no", "not", "of", "on", "or", "our", "that",
        "the", "their", "them", "then", "there", "this", "to", "up", "us",
        "was", "we", "what", "when", "which", "who", "will", "with", "would",
        "you", "your", "property", "real", "estate", "florida", "law", "legal",
    }
)


def _keys_present() -> bool:
    """True only when both Pinecone and Voyage keys are configured."""
    settings = get_settings()
    return bool(settings.pinecone_api_key and settings.voyage_api_key)


def _tokenize(text: str) -> list[str]:
    """Lowercase word tokens with stop-words removed (deterministic)."""
    words = re.findall(r"[a-z0-9]+", text.lower())
    return [w for w in words if w not in _STOPWORDS and len(w) > 1]


def embed(texts: list[str]) -> list[list[float]]:
    """Embed texts with Voyage ``voyage-law-2``.

    The ``voyageai`` import is performed lazily so this module imports without
    the package. Raises ``RuntimeError`` if the key/package are unavailable.

    Args:
        texts: raw strings to embed.
    Returns:
        A list of float vectors, one per input string.
    """
    settings = get_settings()
    if not settings.voyage_api_key:
        raise RuntimeError("VOYAGE_API_KEY is not set; cannot embed.")
    try:
        import voyageai  # lazy import — not required to load this module
    except ImportError as exc:  # pragma: no cover - environment dependent
        raise RuntimeError(
            "voyageai package is not installed; run `pip install voyageai`."
        ) from exc

    vo = voyageai.Client(api_key=settings.voyage_api_key)
    result = vo.embed(texts, model=_EMBED_MODEL, input_type="document")
    return list(result.embeddings)


def _pinecone_index() -> Any:
    """Lazily construct and return the Pinecone index handle."""
    settings = get_settings()
    if not settings.pinecone_api_key:
        raise RuntimeError("PINECONE_API_KEY is not set; cannot reach vector store.")
    try:
        from pinecone import Pinecone  # lazy import
    except ImportError as exc:  # pragma: no cover - environment dependent
        raise RuntimeError(
            "pinecone package is not installed; run `pip install pinecone`."
        ) from exc

    pc = Pinecone(api_key=settings.pinecone_api_key)
    return pc.Index(settings.pinecone_index)


def _metadata_for(entry: dict) -> dict:
    """Extract the subset of corpus fields stored as vector metadata.

    ``text`` is included so retrieval can return the summary without a second
    lookup, while keeping the structured citation fields addressable.
    """
    meta = {field: entry.get(field, "") for field in _METADATA_FIELDS}
    meta["text"] = entry.get("text", "")
    return meta


def ingest(corpus: list[dict] = STARTER_CORPUS, dry_run: bool = False) -> dict:
    """Embed and upsert the corpus into Pinecone.

    Section-aware: each corpus entry is treated as one retrievable section and
    upserted as a single vector keyed by its ``id`` with citation metadata.

    Args:
        corpus: list of corpus entries (defaults to the starter corpus).
        dry_run: when True, chunk + count only — NO embedding and NO network
            calls. Use this to verify the pipeline before keys are provisioned.
    Returns:
        A dict of counts: ``{"entries", "embedded", "upserted", "dry_run"}``.
    """
    entries = list(corpus)
    if dry_run:
        return {
            "entries": len(entries),
            "embedded": 0,
            "upserted": 0,
            "dry_run": True,
        }

    vectors_text = [e["text"] for e in entries]
    embeddings = embed(vectors_text)

    index = _pinecone_index()
    payload = [
        {
            "id": entry["id"],
            "values": vector,
            "metadata": _metadata_for(entry),
        }
        for entry, vector in zip(entries, embeddings)
    ]
    index.upsert(vectors=payload)

    return {
        "entries": len(entries),
        "embedded": len(embeddings),
        "upserted": len(payload),
        "dry_run": False,
    }


def retrieve(
    query: str,
    top_k: int = 6,
    min_score: float = 0.75,
) -> list[dict]:
    """Retrieve cited passages relevant to ``query``.

    When Pinecone/Voyage keys are present, embeds the query and queries the
    vector store, returning matches filtered by ``min_score``. When keys are
    absent — or any provider call fails — transparently falls back to the
    deterministic :func:`keyword_fallback` so the Legal agent always functions.

    Args:
        query: natural-language legal question / transaction context.
        top_k: maximum number of matches to return.
        min_score: minimum similarity score to keep a match.
    Returns:
        A list of dicts with ``citation``, ``title``, ``text``, ``score``, and
        the remaining metadata fields.
    """
    if not _keys_present():
        return keyword_fallback(query)[:top_k]

    try:
        vector = embed([query])[0]
        index = _pinecone_index()
        result = index.query(
            vector=vector,
            top_k=top_k,
            include_metadata=True,
        )
    except Exception:  # noqa: BLE001 - any provider failure -> safe fallback
        return keyword_fallback(query)[:top_k]

    matches: list[dict] = []
    for match in result.get("matches", []):
        score = float(match.get("score", 0.0))
        if score < min_score:
            continue
        meta = match.get("metadata", {}) or {}
        matches.append(
            {
                "id": match.get("id", ""),
                "citation": meta.get("citation", ""),
                "title": meta.get("title", ""),
                "text": meta.get("text", ""),
                "source_url": meta.get("source_url", ""),
                "law_type": meta.get("law_type", ""),
                "effective_date": meta.get("effective_date", ""),
                "score": score,
            }
        )
    return matches


def keyword_fallback(query: str, corpus: list[dict] = STARTER_CORPUS) -> list[dict]:
    """Deterministic, no-vector-DB retrieval over the starter corpus.

    Scores each entry by term overlap between the query tokens and the entry's
    title + citation + text. Requires no API keys or packages, so the Legal
    agent can be exercised and unit-tested offline.

    Args:
        query: natural-language query.
        corpus: corpus to search (defaults to the starter corpus).
    Returns:
        Entries with a non-zero overlap, highest score first. Each result mirrors
        the vector-path shape (adds a normalized ``score``).
    """
    query_tokens = set(_tokenize(query))
    if not query_tokens:
        return []

    scored: list[tuple[float, dict]] = []
    for entry in corpus:
        haystack = " ".join(
            (entry.get("title", ""), entry.get("citation", ""), entry.get("text", ""))
        )
        entry_tokens = set(_tokenize(haystack))
        overlap = query_tokens & entry_tokens
        if not overlap:
            continue
        # Normalize by query size so score is a 0..1 coverage fraction.
        score = len(overlap) / len(query_tokens)
        scored.append(
            (
                score,
                {
                    "id": entry.get("id", ""),
                    "citation": entry.get("citation", ""),
                    "title": entry.get("title", ""),
                    "text": entry.get("text", ""),
                    "source_url": entry.get("source_url", ""),
                    "law_type": entry.get("law_type", ""),
                    "effective_date": entry.get("effective_date", ""),
                    "score": round(score, 4),
                },
            )
        )

    # Sort by score desc, then id for a stable deterministic order.
    scored.sort(key=lambda pair: (-pair[0], pair[1]["id"]))
    return [item for _, item in scored]
