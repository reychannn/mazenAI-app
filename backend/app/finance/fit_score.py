"""Finance Fit Score (0-100), 8 weighted components (scope section 5.5).

Pure and deterministic. The score never rewards or penalizes protected traits,
and residency/visa complexity is deliberately the LIGHTEST weight (8) — it
reshapes the program set, it is never a worthiness penalty. Self-declared inputs
only. This is decision-support, not an approval.

Components & weights: Program Match (15), Down Payment Strength (15), DTI (14),
Property Financeability (12), Documentation Strength (12), Income Stability (12),
Credit Readiness (12), Residency & Visa Complexity (8).

Where a self-declared field is absent we score the component at a neutral
midpoint and note the assumption, rather than guessing high or low.
"""
from __future__ import annotations

from typing import Any, Optional

from .pathways import _foreign, _itin, _work_visa, match_pathways

WEIGHTS = {
    "program_match": 15,
    "down_payment": 15,
    "dti": 14,
    "property_financeability": 12,
    "documentation": 12,
    "income_stability": 12,
    "credit_readiness": 12,
    "residency_visa": 8,
}

_CREDIT_FACTOR = {"excellent": 1.0, "good": 0.85, "fair": 0.55, "thin/none": 0.3}


def _band(score: int) -> str:
    if score >= 80:
        return "Strong Fit"
    if score >= 60:
        return "Suitable With Risks"
    if score >= 40:
        return "Human or Lender Review"
    return "Not Suitable As Framed"


def finance_fit_score(profile: dict[str, Any], property: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    """Return ``{score, band, components, notes}``.

    ``components`` maps each of the 8 keys to its earned (fraction-of-weight)
    subscore; ``score`` is their sum rounded to an int in 0..100.
    """
    property = property or {}
    us_status = str(profile.get("us_status") or "")
    credit = str(profile.get("credit_band") or "").lower()
    income = profile.get("annual_income")
    price = property.get("price")
    notes: list[str] = []
    comp: dict[str, float] = {}

    # Program Match — fraction of pathways the profile is eligible for (excluding
    # always-situational ones), floored so at least one path usually exists.
    matched = match_pathways(profile, property)
    eligible = [m for m in matched if m["eligible"]]
    comp["program_match"] = WEIGHTS["program_match"] * (0.35 + 0.65 * min(1.0, len(eligible) / 4.0))

    # Down Payment Strength — no savings field on the profile; neutral midpoint.
    comp["down_payment"] = WEIGHTS["down_payment"] * 0.5
    notes.append("Down-payment strength scored at a neutral midpoint (no savings declared).")

    # DTI — no debt field; approximate from income presence, neutral otherwise.
    if isinstance(income, (int, float)) and income > 0:
        comp["dti"] = WEIGHTS["dti"] * 0.6
    else:
        comp["dti"] = WEIGHTS["dti"] * 0.5
        notes.append("DTI scored at a neutral midpoint (no income/debt declared).")

    # Property Financeability — flood + condo warrantability + affordability ratio.
    fin = 1.0
    if property.get("flood_sfha"):
        fin -= 0.25
    if "condo" in str(property.get("type") or "").lower():
        fin -= 0.15
    if isinstance(income, (int, float)) and isinstance(price, (int, float)) and price > 0:
        ratio = (income * 4.5) / price  # rough affordability headroom
        fin *= max(0.4, min(1.0, ratio))
    comp["property_financeability"] = WEIGHTS["property_financeability"] * max(0.2, fin)

    # Documentation Strength — citizens/PR strongest; work visa/ITIN/foreign need more docs.
    if _foreign(us_status) or _itin(us_status):
        doc = 0.55
    elif _work_visa(us_status):
        doc = 0.7
    else:
        doc = 0.9
    comp["documentation"] = WEIGHTS["documentation"] * doc

    # Income Stability — only income presence is known (self-declared).
    comp["income_stability"] = WEIGHTS["income_stability"] * (0.7 if income else 0.5)

    # Credit Readiness — self-declared band.
    comp["credit_readiness"] = WEIGHTS["credit_readiness"] * _CREDIT_FACTOR.get(credit, 0.5)

    # Residency & Visa Complexity — LIGHTEST; reshapes, never penalizes worthiness.
    if _foreign(us_status) or _itin(us_status):
        res = 0.6
    elif _work_visa(us_status):
        res = 0.8
    else:
        res = 1.0
    comp["residency_visa"] = WEIGHTS["residency_visa"] * res

    score = round(sum(comp.values()))
    score = max(0, min(100, score))
    return {
        "score": score,
        "band": _band(score),
        "components": {k: round(v, 1) for k, v in comp.items()},
        "notes": notes,
    }
