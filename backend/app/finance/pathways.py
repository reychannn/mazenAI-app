"""Twelve financing pathways + deterministic matching (scope section 5.2, 5.6).

Pure, side-effect free. Matching is educational: INELIGIBLE paths are shown WITH
reasons, never hidden, and residency/visa reshapes the program set rather than
penalizing it. No path here is an approval — a licensed lender/MLO decides.
"""
from __future__ import annotations

from typing import Any, Optional

# Each pathway: stable key, display name, who it fits, key inputs, risks, and the
# professional a match hands off to.
PATHWAYS: list[dict[str, Any]] = [
    {"key": "conventional", "name": "Conventional", "best_for": "W-2 buyers with established US credit", "key_inputs": ["credit", "down payment", "DTI"], "risks": ["PMI when LTV > 80%", "non-warrantable condo can block"], "handoff": "lender"},
    {"key": "fha", "name": "FHA", "best_for": "Owner-occupants with lower down payment / fair credit", "key_inputs": ["owner-occupancy", "credit", "MIP"], "risks": ["primary residence only", "condo must be FHA-approved"], "handoff": "lender"},
    {"key": "va", "name": "VA", "best_for": "Eligible veterans / active service members", "key_inputs": ["Certificate of Eligibility"], "risks": ["requires eligible military service"], "handoff": "lender"},
    {"key": "usda", "name": "USDA", "best_for": "Buyers in USDA-eligible rural areas within income limits", "key_inputs": ["rural property", "household income limit"], "risks": ["property must be in an eligible area"], "handoff": "lender"},
    {"key": "fhfc", "name": "Florida Housing (FHFC)", "best_for": "First-time buyers within FHFC income/price limits", "key_inputs": ["first-time buyer", "income limit", "homebuyer education"], "risks": ["income/purchase-price caps by county"], "handoff": "lender"},
    {"key": "foreign_national", "name": "Foreign national", "best_for": "Non-resident foreign buyers without US credit", "key_inputs": ["larger down payment", "foreign income docs"], "risks": ["higher rate/reserves", "SB 264 / FIRPTA context"], "handoff": "specialty_lender"},
    {"key": "itin", "name": "ITIN", "best_for": "Buyers with an ITIN and no SSN", "key_inputs": ["ITIN", "alt credit / income docs"], "risks": ["fewer lenders", "higher pricing"], "handoff": "specialty_lender"},
    {"key": "dscr", "name": "DSCR", "best_for": "Investors qualifying on the property's rent, not personal income", "key_inputs": ["projected rent", "DSCR ratio"], "risks": ["investment only", "reserves required"], "handoff": "specialty_lender"},
    {"key": "portfolio", "name": "Portfolio", "best_for": "Non-standard profiles a lender keeps in-house", "key_inputs": ["lender overlay"], "risks": ["pricing varies by lender"], "handoff": "lender"},
    {"key": "seller_financing", "name": "Seller financing", "best_for": "When the seller carries the note", "key_inputs": ["seller agreement", "terms"], "risks": ["depends on seller willingness"], "handoff": "attorney"},
    {"key": "hard_money", "name": "Hard money / private", "best_for": "Short-term / bridge / rehab investment scenarios", "key_inputs": ["asset value", "exit plan"], "risks": ["high rate", "short term"], "handoff": "specialty_lender"},
    {"key": "cash", "name": "Cash", "best_for": "Buyers purchasing without financing", "key_inputs": ["proof of funds"], "risks": ["source-of-funds / FinCEN context for entities"], "handoff": "attorney"},
]


def _foreign(us_status: str) -> bool:
    s = us_status.lower()
    return "foreign" in s or "non-resident" in s or "nonresident" in s


def _itin(us_status: str) -> bool:
    return "itin" in us_status.lower()


def _work_visa(us_status: str) -> bool:
    s = us_status.lower()
    return any(v in s for v in ("h-1b", "h1b", "l-1", "l1", "o-1", "o1", "tn", "visa"))


def match_pathways(profile: dict[str, Any], property: Optional[dict[str, Any]] = None) -> list[dict[str, Any]]:
    """Return every pathway annotated with ``eligible`` and ``reasons``.

    Reasons are shown for ineligible paths too (transparency, scope section 5.1).
    Determinations here are educational — a lender confirms.
    """
    property = property or {}
    us_status = str(profile.get("us_status") or "")
    use_type = str(profile.get("use_type") or "primary").lower()
    credit = str(profile.get("credit_band") or "").lower()
    ptype = str(property.get("type") or "").lower()
    is_condo = "condo" in ptype
    is_investment = use_type == "investment"
    foreign = _foreign(us_status)

    out: list[dict[str, Any]] = []
    for p in PATHWAYS:
        key = p["key"]
        eligible = True
        reasons: list[str] = []

        if key == "conventional":
            if foreign:
                eligible = False
                reasons.append("Typically needs established US credit; foreign-national programs fit better.")
            if is_condo:
                reasons.append("Condo must be warrantable — confirm with the lender.")
        elif key == "fha":
            if is_investment:
                eligible = False
                reasons.append("FHA is owner-occupied only — not available for investment use.")
            if foreign:
                eligible = False
                reasons.append("Requires eligible residency/SSN; not for non-resident foreign nationals.")
            if is_condo:
                reasons.append("Condo project must be FHA-approved.")
        elif key == "va":
            eligible = False
            reasons.append("Requires an eligible veteran / active service member (Certificate of Eligibility). Confirm your status.")
        elif key == "usda":
            eligible = False
            reasons.append("Property must be in a USDA-eligible rural area — Miami-Dade urban parcels do not qualify.")
        elif key == "fhfc":
            if is_investment:
                eligible = False
                reasons.append("FHFC assistance is for a primary residence, not investment.")
            else:
                reasons.append("Subject to county income and purchase-price limits; typically first-time buyers.")
        elif key == "foreign_national":
            if not foreign:
                eligible = False
                reasons.append("For non-resident foreign buyers; your stated status does not require it.")
            else:
                reasons.append("Reshapes the program set for non-resident buyers — larger down payment/reserves typical.")
        elif key == "itin":
            if not _itin(us_status):
                eligible = False
                reasons.append("For buyers using an ITIN (no SSN).")
        elif key == "dscr":
            if not is_investment:
                eligible = False
                reasons.append("Qualifies on the property's rental income — investment use only.")
        elif key == "portfolio":
            reasons.append("In-house program for non-standard profiles; pricing varies by lender.")
        elif key == "seller_financing":
            reasons.append("Only if the seller agrees to carry the note.")
        elif key == "hard_money":
            if not is_investment:
                eligible = False
                reasons.append("Short-term/bridge financing — geared to investment/rehab, not primary homes.")
        elif key == "cash":
            reasons.append("Always an option if buying without financing; entity/trust cash triggers FinCEN reporting context.")

        out.append({**p, "eligible": eligible, "reasons": reasons})
    return out
