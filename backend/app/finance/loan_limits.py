"""County loan limits for Miami-Dade (FIPS 12086).

Conforming (FHFA) and FHA limits change annually. Where a live source needs a key
we fall back to clearly-labeled reference values and flag ``confirm`` so the UI
never presents a stale cap as authoritative. VA has had no county loan cap for
full-entitlement borrowers since 2020.

Sources:
  * FHFA conforming loan limits (baseline one-unit) — fhfa.gov.
  * FHA "floor" one-unit limit — Miami-Dade is not a high-cost area, so it sits at
    the national floor — hud.gov ML. Live lookup via the huduser.gov FHA limits
    API when HUD_API_TOKEN is set.
"""
from __future__ import annotations

from typing import Any

import httpx

from ..config import get_settings

MIAMI_DADE_FIPS = "12086"
MIAMI_DADE_CBSA = "33100"  # Miami-Fort Lauderdale-West Palm Beach, FL

# Reference values (label the year; a lender confirms the current-year figure).
_REF_CONFORMING_ONE_UNIT = 806_500   # FHFA 2025 baseline one-unit
_REF_FHA_FLOOR_ONE_UNIT = 524_225    # FHA 2025 floor one-unit (Miami-Dade = floor)
_REF_YEAR = 2025


def _hud_fha_limit() -> int | None:
    """Best-effort live FHA one-unit limit from the huduser.gov API (needs token)."""
    settings = get_settings()
    if not settings.hud_api_token:
        return None
    try:
        with httpx.Client() as client:
            r = client.get(
                "https://www.huduser.gov/hudapi/public/fha/limits",
                params={"type": "county", "statecode": "FL", "fips": MIAMI_DADE_FIPS},
                headers={"Authorization": f"Bearer {settings.hud_api_token}"},
                timeout=12.0,
            )
            r.raise_for_status()
            data = r.json()
        # Shape varies; pull the one-unit ("single") limit defensively.
        one = data.get("data", {}).get("single") or data.get("single")
        return int(one) if one else None
    except Exception:
        return None


def miami_dade_limits() -> dict[str, Any]:
    """Return the county's conforming / FHA / VA loan-limit context."""
    fha_live = _hud_fha_limit()
    return {
        "county": "Miami-Dade",
        "fips": MIAMI_DADE_FIPS,
        "cbsa": MIAMI_DADE_CBSA,
        "conforming_one_unit": _REF_CONFORMING_ONE_UNIT,
        "fha_one_unit": fha_live or _REF_FHA_FLOOR_ONE_UNIT,
        "va_note": "No VA county loan limit for full-entitlement borrowers (since 2020).",
        "reference_year": _REF_YEAR,
        "confirm": fha_live is None,
        "source": "HUD FHA limits API" if fha_live else f"FHFA/HUD {_REF_YEAR} reference values",
    }


def classify_loan_size(loan: float, limits: dict[str, Any] | None = None) -> dict[str, Any]:
    """Flag whether a loan exceeds the conforming / FHA caps (informational)."""
    limits = limits or miami_dade_limits()
    conforming = limits["conforming_one_unit"]
    fha = limits["fha_one_unit"]
    return {
        "is_jumbo": loan > conforming,
        "over_fha_limit": loan > fha,
        "conforming_one_unit": conforming,
        "fha_one_unit": fha,
    }
