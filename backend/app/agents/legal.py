"""Legal & Regulation Agent — educational compliance intelligence (scope section 6).

Hard boundary: surface + cite + route. It NEVER interprets law for the user's
facts, gives legal advice, or determines legality — that would be UPL. The
defining rule is ZERO HALLUCINATED LAW: every legal statement (and every legal
flag) must carry a citation retrieved from the corpus. If nothing is retrieved,
the agent says so and routes to an attorney rather than answering from memory.

LangGraph node: ``run(state) -> dict``. Works WITHOUT an API key (falls back to a
templated list of the retrieved citations + attorney routing).
"""
from __future__ import annotations

from typing import Any

from ..llm import call_claude
from ..state import AgentState, Flag
from ..legal import retrieval, rules

SYSTEM_PROMPT = """\
You are the Legal & Regulation agent for a Florida real-estate readiness platform.
You provide EDUCATIONAL legal/regulatory intelligence ONLY. You must NEVER:
- give legal advice or an opinion, form an attorney-client relationship,
- determine that something is legal/illegal, or interpret how the law applies to
  this specific person's facts (that is the unauthorized practice of law).

You may ONLY: surface which rules are potentially relevant, quote/cite them, and
route the person to a licensed attorney.

ZERO HALLUCINATED LAW — this is absolute:
- Use ONLY the retrieved passages provided to you below. Do not cite any statute,
  rule, or case that is not in those passages.
- Every statement you make that references law MUST include the citation of the
  passage it came from.
- If the retrieved passages are empty or don't cover the question, say exactly
  that and route the person to an attorney. Do not fill the gap from memory.

For every flag you raise, include the citation of the passage that supports it.
Keep confidence honest: contested or unsettled points are presented as such and
routed to counsel, never resolved by you.
"""

# JSON Schema for the structured legal assessment.
ASSESSMENT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "assistant_message",
        "compliance_score",
        "confidence",
        "flags",
        "human_review_triggers",
        "routing",
    ],
    "properties": {
        "assistant_message": {
            "type": "string",
            "description": "Cited, plain-language surfacing of relevant rules. Never advice.",
        },
        "compliance_score": {"type": "integer", "minimum": 0, "maximum": 100},
        "confidence": {"type": "string", "enum": ["H", "M", "L"]},
        "flags": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["code", "title", "detail", "severity", "routing", "citation"],
                "properties": {
                    "code": {"type": "string"},
                    "title": {"type": "string"},
                    "detail": {"type": "string"},
                    "severity": {"type": "string", "enum": ["low", "medium", "high"]},
                    "routing": {"type": ["string", "null"]},
                    "citation": {"type": "string"},
                },
            },
        },
        "human_review_triggers": {"type": "array", "items": {"type": "string"}},
        "routing": {"type": "array", "items": {"type": "string"}},
    },
}


def _context(state: AgentState) -> dict[str, Any]:
    """Build a normalized transaction context from the shared state."""
    profile = state.get("icp_profile") or {}
    property = state.get("current_property") or {}
    us_status = str(profile.get("us_status") or "")
    return {
        "transaction_type": state.get("transaction_type", "BUY"),
        "jurisdiction": property.get("area") or "Miami-Dade, FL",
        "buyer_type": "foreign_national" if "foreign" in us_status.lower() else "individual",
        "residency": "non_resident" if "foreign" in us_status.lower() or "non-resident" in us_status.lower() else "resident",
        "citizenship": profile.get("citizenship") or "",
        "ownership_vehicle": profile.get("ownership_vehicle") or "individual",
        "property_class": property.get("type") or "",
        "intended_use": profile.get("use_type") or "",
    }


def _latest_user_text(state: AgentState) -> str:
    for msg in reversed(state.get("conversation_history", []) or []):
        if msg.get("role") == "user":
            return msg.get("content", "")
    return ""


def _valid_flags(raw: list[dict[str, Any]]) -> list[Flag]:
    """Keep only flags carrying a citation (zero-hallucination enforcement)."""
    out: list[Flag] = []
    for item in raw or []:
        citation = item.get("citation")
        if not citation:
            continue  # drop any legal flag without a citation
        out.append({
            "agent": "legal",
            "code": str(item.get("code", "")),
            "title": str(item.get("title", "")),
            "detail": str(item.get("detail", "")),
            "severity": item.get("severity", "low"),
            "routing": item.get("routing") or "attorney",
            "citation": str(citation),
        })
    return out


def _fallback_answer(passages: list[dict[str, Any]]) -> tuple[str, list[Flag]]:
    """No-API-key path: surface the retrieved citations + attorney routing."""
    if not passages:
        return (
            "I couldn't find governing Florida rules for that in the current corpus. "
            "Please have a licensed Florida real-estate attorney review this.",
            [],
        )
    lines = ["Potentially relevant Florida/federal rules (educational — confirm with an attorney):"]
    flags: list[Flag] = []
    for p in passages:
        lines.append(f"• {p['title']} [{p['citation']}] — {p['text']}")
        flags.append({
            "agent": "legal",
            "code": p.get("law_type", "legal"),
            "title": p["title"],
            "detail": p["text"],
            "severity": "medium",
            "routing": "attorney",
            "citation": p["citation"],
        })
    lines.append("This surfaces and cites rules; it is not legal advice.")
    return "\n".join(lines), flags


def run(state: AgentState) -> dict[str, Any]:
    """LangGraph node: retrieve cited rules and produce a legal assessment."""
    ctx = _context(state)
    question = _latest_user_text(state)
    domains = rules.applicable_domains(ctx)

    # Build a retrieval query from the question + domain terms so both a general
    # legal question and a transaction context surface cited passages.
    query = " ".join([question] + domains) or question
    passages = retrieval.retrieve(query)

    existing = list(state.get("flags", []) or [])

    # If the passages are empty, there is nothing to cite — do not answer from memory.
    if not passages:
        answer, _ = _fallback_answer(passages)
        return {"answer": answer, "legal_context": {"passages": [], "domains": domains}, "flags": existing}

    # Try a Claude-authored cited assessment; fall back to a templated citation list.
    passage_block = "\n".join(f"[{p['citation']}] {p['title']}: {p['text']}" for p in passages)
    user_msg = (
        f"Transaction context: {ctx}\n\n"
        f"Buyer's question: {question!r}\n\n"
        f"RETRIEVED PASSAGES (cite only these):\n{passage_block}"
    )
    try:
        result = call_claude(SYSTEM_PROMPT, [{"role": "user", "content": user_msg}], schema=ASSESSMENT_SCHEMA)
        answer = result.get("assistant_message", "")
        new_flags = _valid_flags(result.get("flags", []))
        legal_context = {
            "passages": passages,
            "domains": domains,
            "compliance_score": result.get("compliance_score"),
            "confidence": result.get("confidence"),
            "human_review_triggers": result.get("human_review_triggers", []),
            "routing": result.get("routing", []),
        }
    except RuntimeError:
        answer, new_flags = _fallback_answer(passages)
        legal_context = {"passages": passages, "domains": domains}

    return {"answer": answer, "legal_context": legal_context, "flags": existing + new_flags}
