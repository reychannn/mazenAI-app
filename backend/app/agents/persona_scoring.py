"""Deterministic Persona complexity + segment logic (no external calls).

This module is the *independent check* on the Persona Agent: the model produces
its own complexity score, drivers and segment, but this pure code recomputes
them from the structured profile so the system never depends solely on the LLM.
It mirrors the baseline weights in ``src/lib/analysis.ts`` (``computeComplexity``)
and extends them to the driver set named in scope section 3.

Governance: protected traits (race, religion, national origin, familial status,
disability, sex) MUST NEVER be inputs here. Only self-declared, legitimate
underwriting-relevant signals are read. Nothing here is a verification or a
determination — it is an educational complexity read.
"""
from __future__ import annotations

import re
from typing import Any, Optional

# --- Band thresholds (scope section 3) --------------------------------------
# 0–34 Low, 35–64 Moderate, 65–84 High, 85–100 Professional Review.
_BAND_LOW_MAX = 34
_BAND_MODERATE_MAX = 64
_BAND_HIGH_MAX = 84

# --- Detection patterns (case-insensitive) ----------------------------------
# Work visas: H-1B / L-1 / O-1 / TN / E-2 etc. — high complexity.
_WORK_VISA_RE = re.compile(r"h-?1b|l-?1|o-?1|tn\b|e-?2|work visa|\bvisa\b", re.I)
# Non-resident foreign national / ITIN — highest complexity.
_FOREIGN_RE = re.compile(r"itin|foreign national|non-?resident|foreign\b", re.I)
# DACA / TPS — high, between work visa and foreign national.
_DACA_TPS_RE = re.compile(r"daca|tps|deferred action|temporary protected", re.I)
# Permanent resident / green card — lower complexity.
_PR_RE = re.compile(r"permanent resident|green ?card|lpr\b|\bpr\b", re.I)
# US citizen — lowest complexity.
_CITIZEN_RE = re.compile(r"u\.?s\.? citizen|us citizen|citizen|natural", re.I)

_US_CITIZENSHIP_RE = re.compile(r"united states|u\.?s\.?a\.?|u\.?s\.?|america", re.I)
_SELF_EMPLOYED_RE = re.compile(
    r"self[-\s]?employed|1099|business owner|freelanc|contractor|sole prop", re.I
)


def _text(profile: dict[str, Any], *fields: str) -> str:
    """Concatenate the named string fields into one lowercase haystack."""
    parts = [str(profile.get(f) or "") for f in fields]
    return " ".join(parts).lower()


def _credit(profile: dict[str, Any]) -> str:
    return str(profile.get("credit_band") or "").lower()


def compute_complexity(profile: dict[str, Any]) -> tuple[int, list[str]]:
    """Return ``(score, drivers)`` for a (partial) buyer profile.

    ``score`` is clamped to 0–100. ``drivers`` are short human-readable strings
    naming each contribution, e.g. ``"Work visa status (+18)"``. The
    residency/visa dimension carries the highest single weight (~25).

    Only self-declared, underwriting-relevant fields are read; protected traits
    are never inputs.
    """
    score = 10  # everyone starts with a small baseline of process complexity
    drivers: list[str] = []

    status = str(profile.get("us_status") or "").lower()
    citizenship = str(profile.get("citizenship") or "")

    # --- Residency / visa dimension (highest weight) ---
    # Evaluate most-complex first so a single, dominant driver is recorded.
    if _FOREIGN_RE.search(status):
        score += 25
        drivers.append("Non-resident / ITIN residency status (+25)")
    elif _DACA_TPS_RE.search(status):
        score += 20
        drivers.append("DACA / TPS status (+20)")
    elif _WORK_VISA_RE.search(status):
        score += 18
        drivers.append("Work visa status (H-1B/L-1/O-1/TN) (+18)")
    elif _PR_RE.search(status):
        score += 5
        drivers.append("Permanent resident status (+5)")
    elif _CITIZEN_RE.search(status):
        drivers.append("US citizen — lowest residency complexity (+0)")

    # --- Non-US citizenship (independent of the visa/status signal) ---
    if citizenship and not _US_CITIZENSHIP_RE.search(citizenship):
        score += 10
        drivers.append("Non-US citizenship (+10)")

    # --- Credit dimension (self-declared) ---
    credit = _credit(profile)
    if "thin" in credit or "none" in credit:
        score += 15
        drivers.append("Thin / no credit file (+15)")
    elif credit == "fair":
        score += 8
        drivers.append("Fair credit band (+8)")

    # --- Property use / goal dimension ---
    if str(profile.get("use_type") or "") == "investment":
        score += 12
        drivers.append("Investment use type (+12)")

    # --- Employment dimension (self-declared) ---
    if _SELF_EMPLOYED_RE.search(_text(profile, "us_status", "household", "goal")):
        score += 12
        drivers.append("Self-employment income (+12)")

    # --- Co-buyer dimension ---
    if str(profile.get("co_buyer") or "").strip():
        score += 5
        drivers.append("Co-buyer on the transaction (+5)")

    score = max(0, min(100, score))
    return score, drivers


def complexity_band(score: int) -> str:
    """Map a 0–100 score to its named band (scope section 3)."""
    if score <= _BAND_LOW_MAX:
        return "Low"
    if score <= _BAND_MODERATE_MAX:
        return "Moderate"
    if score <= _BAND_HIGH_MAX:
        return "High"
    return "Professional Review"


# --- Segment classification --------------------------------------------------
# The 10 persona segments from scope section 3. Commercial Buyer is flagged as
# out of scope for this consumer product.
SEGMENTS = [
    "First-Time Buyer",
    "Foreign Buyer",
    "H-1B Professional",
    "Retiree",
    "Family Relocating",
    "Investor",
    "STR Investor",
    "Luxury Buyer",
    "Land Developer",
    "Commercial Buyer",
]

_COMMERCIAL_RE = re.compile(
    r"commercial|office building|retail space|warehouse|multifamily|mixed[-\s]?use",
    re.I,
)
_LAND_RE = re.compile(r"\bland\b|raw lot|vacant lot|develop|subdivi|new construction lot", re.I)
_STR_RE = re.compile(r"short[-\s]?term|airbnb|vrbo|\bstr\b|vacation rental|nightly rental", re.I)
_LUXURY_RE = re.compile(r"luxury|estate|waterfront|penthouse|high[-\s]?end", re.I)
_RETIRE_RE = re.compile(r"retire|retirement|55\+|downsiz", re.I)
_FAMILY_RE = re.compile(r"family|children|kids|schools?|relocat|moving for work", re.I)
_FIRST_TIME_RE = re.compile(r"first[-\s]?time|first home|never owned|starter", re.I)

_LUXURY_INCOME_FLOOR = 500_000


def classify_segment(profile: dict[str, Any]) -> str:
    """Classify a profile into one of the 10 persona segments.

    Rules are evaluated from most-specific/most-constraining to most-general so
    that, e.g., a short-term-rental investor is not merely tagged ``Investor``.
    """
    status = str(profile.get("us_status") or "").lower()
    citizenship = str(profile.get("citizenship") or "")
    goal = _text(profile, "goal", "household", "use_type", "move_timeline")
    use_type = str(profile.get("use_type") or "")
    income = profile.get("annual_income")

    # Out-of-scope commercial first — it overrides everything.
    if _COMMERCIAL_RE.search(goal):
        return "Commercial Buyer"
    if _LAND_RE.search(goal):
        return "Land Developer"

    # Investor variants.
    is_investment = use_type == "investment" or "invest" in goal
    if is_investment and _STR_RE.search(goal):
        return "STR Investor"

    # Luxury — high self-declared income or explicit luxury intent.
    if _LUXURY_RE.search(goal) or (isinstance(income, int) and income >= _LUXURY_INCOME_FLOOR):
        return "Luxury Buyer"

    if is_investment:
        return "Investor"

    # Residency-driven segments. Check work-visa status before the general
    # non-US-citizenship test, since a work-visa holder is by definition a
    # non-US citizen but belongs in H-1B Professional, not Foreign Buyer.
    if _FOREIGN_RE.search(status):
        return "Foreign Buyer"
    if _WORK_VISA_RE.search(status):
        return "H-1B Professional"
    if citizenship and not _US_CITIZENSHIP_RE.search(citizenship):
        return "Foreign Buyer"

    # Life-stage / situation segments.
    if _RETIRE_RE.search(goal):
        return "Retiree"
    if _FAMILY_RE.search(goal):
        return "Family Relocating"

    if _FIRST_TIME_RE.search(goal):
        return "First-Time Buyer"

    # Sensible default for a consumer buyer with no stronger signal.
    return "First-Time Buyer"
