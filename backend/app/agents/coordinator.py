"""Autonomous transaction coordinator — the "Uber dispatch" for a whole deal.

This is the orchestration behind the client's "Uber for real estate" vision. Given
a user + a chosen property, it runs the entire behind-the-scenes pipeline in one
shot and returns a single TransactionPlan the app animates through. The user makes
no decisions: the platform picks the financing route, assigns the professionals,
and drafts the packets that go out for attestation/signature.

Distinct from ``orchestrator.py`` (the conversational chat-turn router). Here there
is no chat and no user input mid-flight — it reuses the deterministic finance and
legal engines directly and adds professional assignment + packet drafting.

Degrades gracefully: every engine already has a keyless deterministic path, so the
plan computes fully without any API key; Claude only upgrades the drafted packets.
"""
from __future__ import annotations

from typing import Any, Optional

from .. import db, professionals
from ..finance import cost_model
from ..legal import rules
from ..llm import call_claude
from . import finance

# ETAs (days) for the platform-run stages, in order. Summed into the headline
# timeline. Compressed vs. a real close, but ordered like a real transaction.
STAGE_DEFS: list[dict[str, Any]] = [
    {"key": "financing", "label": "Arranging your financing", "eta_days": 5},
    {"key": "documents", "label": "Preparing your documents", "eta_days": 4},
    {"key": "offer", "label": "Submitting your offer", "eta_days": 3},
    {"key": "contract", "label": "Under contract", "eta_days": 7},
    {"key": "closing", "label": "Closing with the attorney", "eta_days": 21},
    {"key": "deed", "label": "Recording your title deed", "eta_days": 2},
]

# Consumer revenue model (PDF §9.1): one-time activation + optional capped success fee.
PLATFORM_ACTIVATION_FEE = 490.0
SUCCESS_FEE_RATE = 0.0025
SUCCESS_FEE_CAP = 2500.0

DRAFTS_SCHEMA: dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": ["drafts"],
    "properties": {
        "drafts": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["role", "subject", "body"],
                "properties": {
                    "role": {"type": "string"},
                    "subject": {"type": "string"},
                    "body": {"type": "string"},
                },
            },
        }
    },
}

DRAFT_SYSTEM = """\
You are the transaction coordinator for a Florida real-estate platform. For each
assigned licensed professional, write a concise, professional hand-off packet that
gives them everything they need to review, attest, and sign — as if the platform
prepared the file on the buyer's behalf. Include the buyer's relevant details and
the property details. Do NOT give legal or financial advice or state eligibility;
you are assembling and routing a file for a licensed professional to act on. Keep
each body under ~150 words, factual, and specific to that professional's role.
"""


def _foreign(us_status: str) -> bool:
    s = (us_status or "").lower()
    return "foreign" in s or "non-resident" in s or "nonresident" in s


def _legal_context(profile: dict[str, Any], property: dict[str, Any]) -> dict[str, Any]:
    """Normalized transaction context for the legal rule engine (mirrors legal._context)."""
    us_status = str(profile.get("us_status") or "")
    return {
        "transaction_type": "BUY",
        "jurisdiction": property.get("area") or "Miami-Dade, FL",
        "buyer_type": "foreign_national" if _foreign(us_status) else "individual",
        "residency": "non_resident" if _foreign(us_status) else "resident",
        "citizenship": profile.get("citizenship") or "",
        "ownership_vehicle": profile.get("ownership_vehicle") or "individual",
        "property_class": property.get("type") or "",
        "intended_use": profile.get("use_type") or "",
    }


# Most-appropriate-first ranking. The platform routes a buyer to the pathway that
# actually fits their profile (a foreign national to a foreign-national program, an
# investor to DSCR), not merely the first eligible one. FHFC/portfolio/cash sit last
# as fallbacks. Anything unlisted sorts after these.
_PATHWAY_PREFERENCE = [
    "foreign_national", "itin", "dscr", "conventional", "fha", "va", "usda",
    "seller_financing", "hard_money", "fhfc", "portfolio", "cash",
]


def _pick_pathway(fi: dict[str, Any]) -> dict[str, Any]:
    """Auto-select the best financing route — the eligible pathway that fits the
    buyer's profile best (per _PATHWAY_PREFERENCE). The user never chooses."""
    eligible = [p for p in fi.get("pathways", []) if p.get("eligible")]
    if not eligible:
        # Nothing standard fits as framed — fall back to portfolio (lender review).
        return {"key": "portfolio", "name": "Portfolio (lender review)", "handoff": "lender"}

    def rank(p: dict[str, Any]) -> int:
        key = p.get("key", "")
        return _PATHWAY_PREFERENCE.index(key) if key in _PATHWAY_PREFERENCE else len(_PATHWAY_PREFERENCE)

    chosen = sorted(eligible, key=rank)[0]
    return {"key": chosen["key"], "name": chosen["name"], "handoff": chosen.get("handoff", "lender")}


def _platform_fee(price: Optional[float]) -> float:
    success = min((price or 0.0) * SUCCESS_FEE_RATE, SUCCESS_FEE_CAP)
    return round(PLATFORM_ACTIVATION_FEE + success, 2)


def _templated_drafts(
    profile: dict[str, Any],
    property: dict[str, Any],
    pathway: dict[str, Any],
    assignments: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Deterministic packet drafts used when no API key is configured."""
    buyer = profile.get("full_name") or "the buyer"
    status = profile.get("us_status") or "not stated"
    addr = property.get("address") or "the selected property"
    price = property.get("price")
    price_s = f"${float(price):,.0f}" if isinstance(price, (int, float)) else "TBD"
    ptype = property.get("type") or "property"
    role_line = {
        "lender": f"Please review {buyer} for the {pathway['name']} pathway and confirm terms.",
        "agent": f"Please prepare and submit the offer packet for {buyer} on {addr}.",
        "inspector": f"Please schedule and complete the inspection of {addr} ({ptype}).",
        "attorney": f"Please review the transaction for {buyer} (status: {status}) and applicable Florida disclosures.",
        "insurance": f"Please bind homeowners + flood coverage for {addr} ahead of closing.",
        "title": f"Please open title and coordinate a wire-fraud-safe closing for {addr}.",
        "closing_attorney": f"Please conduct the closing for {buyer} and record the deed for {addr}.",
    }
    out: list[dict[str, Any]] = []
    for a in assignments:
        role = a["role"]
        out.append({
            "role": role,
            "subject": f"[PropClose] {role.replace('_', ' ').title()} — {addr}",
            "body": (
                f"{role_line.get(role, 'Please review the attached file.')}\n\n"
                f"Buyer: {buyer} · Status: {status}\n"
                f"Property: {addr} · Type: {ptype} · Price: {price_s}\n"
                f"Financing route: {pathway['name']}\n\n"
                f"The platform has assembled the full file. Please review, attest, and sign."
            ),
        })
    return out


def _live_drafts(
    profile: dict[str, Any],
    property: dict[str, Any],
    pathway: dict[str, Any],
    assignments: list[dict[str, Any]],
) -> Optional[list[dict[str, Any]]]:
    """Claude-drafted packets. Returns None if no key / any failure (caller falls back)."""
    roles = ", ".join(a["role"] for a in assignments)
    user_msg = (
        f"Assigned professionals (write one packet each, in this order): {roles}\n\n"
        f"Buyer profile: {profile}\n\nProperty: {property}\n\n"
        f"Chosen financing route: {pathway['name']} ({pathway['key']})."
    )
    try:
        result = call_claude(DRAFT_SYSTEM, [{"role": "user", "content": user_msg}], schema=DRAFTS_SCHEMA)
        drafts = result.get("drafts") if isinstance(result, dict) else None
        return drafts or None
    except Exception:
        return None


def run_transaction(user_id: str, property_id: str, transaction_type: str = "BUY") -> dict[str, Any]:
    """Compute the full autonomous TransactionPlan for a chosen property."""
    profile = db.get_profile(user_id) or {}
    property = db.get_property(property_id, user_id) or {}

    # 1) Finance — deterministic figures; auto-pick the route (no user choice).
    fi = finance.estimate(profile, property)
    pathway = _pick_pathway(fi)

    # 2) Legal — compute applicable domains SILENTLY (decides which pros/drafts we need).
    domains = rules.applicable_domains(_legal_context(profile, property))

    # 3) Professionals — the platform assigns them (fastest + best-rated).
    experts = db.list_experts()
    roles = professionals.required_roles(
        pathway_handoff=pathway.get("handoff"),
        legal_domains=domains,
        flood_sfha=bool(property.get("flood_sfha")),
    )
    assignments = professionals.match(roles, experts)

    # 4) Drafts — live via Claude when a key exists, else templated.
    live_drafts = _live_drafts(profile, property, pathway, assignments)
    drafts = live_drafts if live_drafts is not None else _templated_drafts(profile, property, pathway, assignments)

    # 5) Costs + timeline the user actually sees.
    price = property.get("price")
    price_f = float(price) if isinstance(price, (int, float)) else None
    ctc = fi.get("cash_to_close") or {}
    closing_cost = ctc.get("total")
    # Closing costs & taxes only — cash-to-close minus the down payment (which is
    # already part of the property price, so we never double-count it in the total).
    additional_costs = None
    if closing_cost is not None:
        additional_costs = round(closing_cost - (ctc.get("down_payment") or 0.0), 2)
    scen = fi.get("scenarios") or {}
    monthly_range = None
    if scen:
        monthly_range = [scen["best"]["monthly_total"], scen["worst"]["monthly_total"]]

    # Timeline: base stage etas nudged by professional turnaround + complexity.
    pro_days = sum(a["eta_days"] for a in assignments)
    complexity = int(profile.get("complexity_score") or 0)
    timeline_days = sum(s["eta_days"] for s in STAGE_DEFS) + (pro_days // 3) + (complexity // 25)

    return {
        "closing_cost": closing_cost,
        "cash_to_close": ctc,
        "additional_costs": additional_costs,
        "monthly_piti_range": monthly_range,
        "platform_fee": _platform_fee(price_f),
        "timeline_days": timeline_days,
        "chosen_pathway": {"key": pathway["key"], "name": pathway["name"]},
        "stages": [{"key": s["key"], "label": s["label"], "eta_days": s["eta_days"]} for s in STAGE_DEFS],
        "professionals": assignments,
        "drafts": drafts,
        "internal_flags": domains,          # computed but NOT shown to the user
        "live": live_drafts is not None,
    }
