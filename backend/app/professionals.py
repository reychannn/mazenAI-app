"""Deterministic professional auto-matching — the "Uber dispatch" for experts.

The user never opens a professional directory or picks anyone. Given the set of
roles a transaction needs, this module chooses ONE expert per role from the seeded
`experts` table using objective, auditable signals only:

  * fastest responder first (parsed from the expert's `response` / `avail` text),
  * highest rating as the tiebreak.

This mirrors the PDF's "Professional Matching & Scoring Engine" — performance-based,
RESPA-neutral, and logged. No protected traits ever enter the score.
"""
from __future__ import annotations

import re
from typing import Any, Iterable, Optional

# Illustrative per-role cost (from the seeded `services` prices) surfaced only as
# part of the single closing-cost figure the user sees. Lender/agent carry no
# platform-charged fee here (lender fee is inside financing; agent is commission).
ROLE_SERVICE_PRICE: dict[str, float] = {
    "lender": 0.0,
    "agent": 0.0,
    "attorney": 450.0,
    "inspector": 450.0,
    "title": 1800.0,
    "closing_attorney": 1800.0,
    "insurance": 3200.0,
}

# Rough turnaround (days) each role's work adds — used for the transaction ETA.
ROLE_ETA_DAYS: dict[str, int] = {
    "lender": 5,
    "agent": 3,
    "inspector": 4,
    "attorney": 3,
    "title": 7,
    "insurance": 2,
    "closing_attorney": 5,
}


def _response_hours(text: Optional[str]) -> float:
    """Parse an expert's response/availability text into comparable hours.

    "~2h" -> 2, "~1 day" -> 24, "Next 3 days" -> 72, "This week" -> 120.
    Unknown text sorts last.
    """
    s = (text or "").lower()
    m = re.search(r"(\d+(?:\.\d+)?)\s*h", s)
    if m:
        return float(m.group(1))
    m = re.search(r"(\d+(?:\.\d+)?)\s*day", s)
    if m:
        return float(m.group(1)) * 24.0
    if "on demand" in s or "same day" in s:
        return 1.0
    if "this week" in s:
        return 120.0
    if "next" in s:
        return 96.0
    return 1e9


def _speed_key(expert: dict[str, Any]) -> tuple[float, float]:
    """Sort key: fastest response first, then highest rating (negated)."""
    resp = _response_hours(expert.get("response") or expert.get("avail"))
    rating = float(expert.get("rating") or 0.0)
    return (resp, -rating)


def required_roles(
    *,
    pathway_handoff: Optional[str] = None,
    legal_domains: Optional[Iterable[str]] = None,
    flood_sfha: bool = False,
) -> list[str]:
    """The roles a BUY transaction needs, decided by the platform (not the user).

    Always: a lender (financing), a buyer's agent (offer), a title company
    (contract), and a closing attorney (records the deed) + an inspector.
    Conditionally: an attorney when legal domains apply (foreign/condo/entity),
    and an insurance broker when the property sits in a flood hazard area.
    """
    roles = ["lender", "agent", "inspector", "title", "closing_attorney"]
    if legal_domains:
        roles.insert(2, "attorney")
    if flood_sfha:
        roles.insert(2, "insurance")
    # De-dup, preserve order.
    seen: set[str] = set()
    return [r for r in roles if not (r in seen or seen.add(r))]


def _map_handoff_to_role(handoff: Optional[str]) -> str:
    """Pathway handoffs like 'specialty_lender' collapse to a seeded role."""
    h = (handoff or "lender").lower()
    if "lender" in h:
        return "lender"
    if h == "attorney":
        return "attorney"
    return h


def match(roles: Iterable[str], experts: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Return one assignment per requested role (fastest, then best-rated).

    Roles with no matching expert are skipped rather than faked.
    """
    by_role: dict[str, list[dict[str, Any]]] = {}
    for e in experts:
        by_role.setdefault(str(e.get("role")), []).append(e)

    out: list[dict[str, Any]] = []
    for role in roles:
        candidates = sorted(by_role.get(role, []), key=_speed_key)
        if not candidates:
            continue
        best = candidates[0]
        out.append({
            "role": role,
            "expert_id": str(best.get("id")),
            "name": best.get("name"),
            "firm": best.get("firm"),
            "cost": ROLE_SERVICE_PRICE.get(role, 0.0),
            "cost_label": best.get("cost"),
            "eta_days": ROLE_ETA_DAYS.get(role, 3),
            "response": best.get("response"),
        })
    return out
