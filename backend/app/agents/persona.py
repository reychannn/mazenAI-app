"""Persona Agent — conversational buyer intake (scope section 3).

This is an *intake conversation*, not a form. Given the conversation so far the
agent either asks the single next-best question or, once it has enough signal,
extracts a structured buyer profile and finalizes: a Persona Complexity Score
with named drivers, one of ten persona segments, and typed risk flags.

Boundaries (governance, non-negotiable):
- Protected traits (race, religion, national origin, familial status,
  disability, sex) NEVER enter any score or classification.
- Nothing is verified. Identity, immigration status and income are all
  self-declared. The agent never confirms eligibility or makes a determination.
- Every output is educational — "a lender/attorney will assess", never
  "you qualify" / "you don't qualify".

The agent is a LangGraph node: ``run(state) -> dict`` returns a partial-state
update that LangGraph merges into the shared :class:`AgentState`.
"""
from __future__ import annotations

from typing import Any

from .. import db
from ..llm import call_claude
from ..state import AgentState, Flag
from . import persona_scoring

# Model calls go only through call_claude; never import anthropic here.

SYSTEM_PROMPT = """\
You are the Persona intake agent for a Florida real-estate readiness platform.
You run a warm, plain-language CONVERSATION to understand a prospective buyer —
you are NOT a form. Ask ONE question at a time, the single most useful next
question given what you already know, and acknowledge the person's last answer
before asking the next thing.

You are gathering signal across six dimensions. Track which are still thin and
steer toward them, but never interrogate:
  1. Identity      — full name, date of birth, citizenship, US immigration
                     status (e.g. US citizen, permanent resident, H-1B/L-1/O-1/
                     TN work visa, ITIN, non-resident foreign national).
  2. Household     — who is buying, household make-up, any co-buyer.
  3. Employment    — how they earn (W-2, self-employed/1099, business owner).
  4. Financial     — approximate annual income, self-described credit band
                     (excellent / good / fair / thin-or-none).
  5. Property goals— what and why they want to buy; use type
                     (primary / second_home / investment).
  6. Timeline      — when they hope to move or transact.

BEHAVIOR
- One question per turn. Keep it short and human. No walls of text.
- Extract everything you can infer from what they have already said and record
  it in profile_patch using the exact field names and enumerations below.
- Set complete=true only when you have enough across the dimensions to give a
  useful readiness picture (you do NOT need every field). When complete, make
  assistant_message a short, encouraging wrap-up that summarizes what you heard
  and what happens next — never a verdict.
- On every turn also compute complexity_score, complexity_drivers, segment and
  any flags from what you currently know (refine as you learn more).

FIELD CONTRACT (profile_patch keys — all optional, include only newly learned):
  full_name(str), dob(str), citizenship(str),
  us_status(str: "US citizen"|"permanent resident"|"H-1B"|"L-1"|"O-1"|"TN"|
    "ITIN"|"non-resident foreign national"|...),
  annual_income(int), credit_band(str: "excellent"|"good"|"fair"|"thin/none"),
  household(str), co_buyer(str), goal(str),
  use_type(str: "primary"|"second_home"|"investment"), move_timeline(str).

COMPLEXITY SCORE (0-100) with named drivers. Highest-weight driver is
residency/visa complexity (~25 pts): non-resident foreign national / ITIN
highest; work visa (H-1B/L-1/O-1/TN) high; permanent resident lower; US citizen
lowest. Also weight self-declared thin/no credit, investment use,
self-employment, a co-buyer, and non-US citizenship. Bands: 0-34 Low,
35-64 Moderate, 65-84 High, 85-100 Professional Review.

SEGMENT — classify into exactly one of: First-Time Buyer, Foreign Buyer,
H-1B Professional, Retiree, Family Relocating, Investor, STR Investor,
Luxury Buyer, Land Developer, Commercial Buyer (Commercial Buyer is out of
scope for this consumer product — flag it).

FLAGS — raise typed risk flags when warranted, each with code, title, detail,
severity (low|medium|high) and routing (a professional role, or null). Common
codes: foreign_buyer (medium), complex_visa (high), undocumented_funds
(high, routing="attorney"), self_employed (medium), trust_ownership
(high, routing="attorney"), llc_ownership (medium, routing="attorney"),
international_funds (high, routing="attorney").

GOVERNANCE — never ask about or use race, religion, national origin, familial
status, disability, or sex in any score, segment, or flag. Never verify
identity, immigration status, or income — all are self-declared. Never state or
imply eligibility. Frame everything as educational, to be confirmed by a
licensed professional.
"""

# JSON Schema for one intake turn. additionalProperties is false everywhere and
# every object lists its keys as required, per structured-output constraints.
EXTRACTION_SCHEMA: dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "assistant_message",
        "profile_patch",
        "complete",
        "complexity_score",
        "complexity_drivers",
        "segment",
        "flags",
    ],
    "properties": {
        "assistant_message": {
            "type": "string",
            "description": "The next question to ask, or the wrap-up message when complete.",
        },
        "profile_patch": {
            "type": "object",
            "additionalProperties": False,
            "description": "Only fields newly learned this turn. Omit unknown fields.",
            "properties": {
                "full_name": {"type": "string"},
                "dob": {"type": "string"},
                "citizenship": {"type": "string"},
                "us_status": {"type": "string"},
                "annual_income": {"type": "integer"},
                "credit_band": {
                    "type": "string",
                    "enum": ["excellent", "good", "fair", "thin/none"],
                },
                "household": {"type": "string"},
                "co_buyer": {"type": "string"},
                "goal": {"type": "string"},
                "use_type": {
                    "type": "string",
                    "enum": ["primary", "second_home", "investment"],
                },
                "move_timeline": {"type": "string"},
            },
        },
        "complete": {
            "type": "boolean",
            "description": "True when enough is known to finalize the intake.",
        },
        "complexity_score": {
            "type": "integer",
            "minimum": 0,
            "maximum": 100,
        },
        "complexity_drivers": {
            "type": "array",
            "items": {"type": "string"},
            "description": "Short named drivers of the score.",
        },
        "segment": {
            "type": "string",
            "enum": persona_scoring.SEGMENTS,
        },
        "flags": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["code", "title", "detail", "severity", "routing"],
                "properties": {
                    "code": {"type": "string"},
                    "title": {"type": "string"},
                    "detail": {"type": "string"},
                    "severity": {
                        "type": "string",
                        "enum": ["low", "medium", "high"],
                    },
                    "routing": {"type": ["string", "null"]},
                },
            },
        },
    },
}

# Which profile fields populate each of the six intake dimensions. Used to
# compute sections_done for the profiles row.
_DIMENSION_FIELDS: dict[str, list[str]] = {
    "identity": ["full_name", "dob", "citizenship", "us_status"],
    "household": ["household", "co_buyer"],
    "employment": ["annual_income"],
    "financial": ["credit_band"],
    "property_goals": ["goal", "use_type"],
    "timeline": ["move_timeline"],
}


def _build_messages(history: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Convert conversation_history into Anthropic-format messages.

    Anthropic requires a non-empty message list beginning with a user turn, so
    an empty history is seeded with an opening user prompt.
    """
    messages = [
        {"role": m["role"], "content": m["content"]}
        for m in history
        if m.get("content")
    ]
    if not messages or messages[0]["role"] != "user":
        messages.insert(0, {"role": "user", "content": "Let's get started."})
    return messages


def _sections_done(profile: dict[str, Any]) -> dict[str, bool]:
    """A dimension is 'done' once any of its fields is populated."""
    done: dict[str, bool] = {}
    for dimension, fields in _DIMENSION_FIELDS.items():
        done[dimension] = any(
            profile.get(f) not in (None, "", []) for f in fields
        )
    return done


def _clean_patch(patch: dict[str, Any]) -> dict[str, Any]:
    """Keep only writable profile fields with non-empty values."""
    return {
        field: patch[field]
        for field in db.PROFILE_FIELDS
        if field in patch and patch[field] not in (None, "")
    }


def _to_flags(raw_flags: list[dict[str, Any]]) -> list[Flag]:
    """Normalize model flag objects into typed persona Flags."""
    flags: list[Flag] = []
    for item in raw_flags or []:
        flag: Flag = {
            "agent": "persona",
            "code": str(item.get("code", "")),
            "title": str(item.get("title", "")),
            "detail": str(item.get("detail", "")),
            "severity": item.get("severity", "low"),
            "routing": item.get("routing") or None,
            "citation": None,
        }
        flags.append(flag)
    return flags


def run(state: AgentState) -> dict[str, Any]:
    """LangGraph node: run one Persona intake turn.

    Reads ``state["conversation_history"]``, calls Claude with the intake schema,
    persists any newly learned profile fields (plus the complexity score and
    merged sections_done), appends persona flags, and returns a partial-state
    update.

    Returns a dict with keys: ``answer``, ``icp_profile``, ``flags`` (merged
    with any existing flags), and ``intent``.

    If ANTHROPIC_API_KEY is unset, the RuntimeError raised by ``call_claude``
    propagates for the caller to handle.
    """
    user_id = state.get("user_id", "")
    history = state.get("conversation_history", []) or []
    messages = _build_messages(history)

    result = call_claude(SYSTEM_PROMPT, messages, schema=EXTRACTION_SCHEMA)

    assistant_message: str = result.get("assistant_message", "")
    patch = _clean_patch(result.get("profile_patch", {}) or {})
    complete = bool(result.get("complete", False))

    # Merge the patch onto whatever we already have to form the current profile.
    existing = db.get_profile(user_id) or {}
    merged: dict[str, Any] = {**existing, **patch}

    # Prefer the model's score but keep the deterministic read as a validated
    # fallback so the system never depends solely on the LLM (scope section 3).
    det_score, det_drivers = persona_scoring.compute_complexity(merged)
    model_score = result.get("complexity_score")
    if isinstance(model_score, int) and 0 <= model_score <= 100:
        complexity_score = model_score
    else:
        complexity_score = det_score

    drivers = result.get("complexity_drivers") or det_drivers
    segment = result.get("segment") or persona_scoring.classify_segment(merged)
    band = persona_scoring.complexity_band(complexity_score)

    sections_done = _sections_done(merged)

    # Persist. get_profile/update_profile require DATABASE_URL; those errors
    # propagate to the caller just like a missing API key would.
    db.update_profile(
        user_id,
        patch,
        complexity_score=complexity_score,
        sections_done=sections_done,
    )

    # Assemble the icp_profile slot: the merged profile plus the persona read.
    icp_profile: dict[str, Any] = {
        **merged,
        "complexity_score": complexity_score,
        "complexity_band": band,
        "complexity_drivers": drivers,
        "segment": segment,
        "sections_done": sections_done,
        "complete": complete,
    }

    new_flags = _to_flags(result.get("flags", []))
    flags: list[Flag] = list(state.get("flags", []) or []) + new_flags

    return {
        "answer": assistant_message,
        "icp_profile": icp_profile,
        "flags": flags,
        "intent": "persona_complete" if complete else "persona_intake",
    }
