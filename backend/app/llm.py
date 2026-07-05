"""Shared Anthropic client and the single call helper every agent uses.

Model: claude-opus-4-8, adaptive thinking. When a JSON schema is passed, the
response is constrained with structured outputs (output_config.format) and the
parsed object is returned; otherwise the concatenated text is returned.

Per the claude-api guidance: adaptive thinking only (no budget_tokens / temperature),
stream for large outputs. These calls are short (one agent turn) so we use the
non-streaming path with a generous max_tokens.
"""
from __future__ import annotations

import json
from typing import Any, Optional

from anthropic import Anthropic

from .config import get_settings

_client: Optional[Anthropic] = None


def client() -> Anthropic:
    """Lazily construct the client so the service boots without a key present."""
    global _client
    if _client is None:
        settings = get_settings()
        if not settings.anthropic_api_key:
            raise RuntimeError(
                "ANTHROPIC_API_KEY is not set. Add it to backend/.env before "
                "calling any Claude-backed endpoint."
            )
        _client = Anthropic(api_key=settings.anthropic_api_key)
    return _client


def call_claude(
    system: str,
    messages: list[dict[str, Any]],
    schema: Optional[dict[str, Any]] = None,
    max_tokens: int = 8000,
) -> Any:
    """One agent turn.

    Args:
        system: system prompt.
        messages: Anthropic-format messages ([{"role","content"}...]).
        schema: optional JSON Schema. When given, the model is constrained to it
            and the parsed dict is returned. When None, returns response text.
    Returns:
        dict (schema given) or str (no schema).
    """
    settings = get_settings()
    kwargs: dict[str, Any] = {
        "model": settings.claude_model,
        "max_tokens": max_tokens,
        "thinking": {"type": "adaptive"},
        "system": system,
        "messages": messages,
    }
    if schema is not None:
        kwargs["output_config"] = {
            "format": {"type": "json_schema", "schema": schema}
        }

    resp = client().messages.create(**kwargs)

    text = "".join(
        block.text for block in resp.content if getattr(block, "type", None) == "text"
    )
    if schema is not None:
        return json.loads(text)
    return text
