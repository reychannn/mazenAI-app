"""Live mortgage-rate context from FRED (keyless).

Pulls the latest Freddie Mac PMMS 30-yr and 15-yr fixed rates and the 10-yr
Treasury from the St. Louis Fed's public CSV endpoint — no API key required.
Rates are CONTEXT to confirm with a licensed lender, never a quote. Falls back to
the cost-model constant if FRED is unreachable, and caches for a few hours.

Series:
  MORTGAGE30US  Freddie Mac 30-Year Fixed Rate Mortgage Average (weekly)
  MORTGAGE15US  Freddie Mac 15-Year Fixed Rate Mortgage Average (weekly)
  DGS10         10-Year Treasury Constant Maturity (daily)
"""
from __future__ import annotations

import time
from typing import Optional

import httpx

from .cost_model import DEFAULT_ANNUAL_RATE

_FRED_CSV = "https://fred.stlouisfed.org/graph/fredgraph.csv?id={series}"
_CACHE_TTL_SECONDS = 6 * 3600
_cache: dict[str, object] = {"at": 0.0, "value": None}


def _parse_latest(csv_text: str) -> Optional[tuple[str, float]]:
    """Most recent (date, value) from a FRED CSV, skipping missing ('.') rows."""
    rows = [ln.split(",") for ln in csv_text.strip().splitlines()[1:]]
    for row in reversed(rows):
        if len(row) < 2:
            continue
        date, val = row[0], row[1].strip()
        if val and val != ".":
            return date, float(val)
    return None


def _latest(series: str) -> Optional[tuple[str, float]]:
    """Return (date, value_percent) of the most recent non-missing observation."""
    try:
        with httpx.Client() as client:
            r = client.get(_FRED_CSV.format(series=series), timeout=12.0)
            r.raise_for_status()
        return _parse_latest(r.text)
    except Exception:
        return None


def get_mortgage_rates(force: bool = False) -> dict:
    """Live rate context as decimals (e.g. 0.0643), with provenance.

    Returns keys: ``rate_30``, ``rate_15``, ``treasury_10`` (floats or None),
    ``as_of`` (date str), ``source``, and ``live`` (bool). Cached ~6h.
    """
    now = time.time()
    if not force and _cache["value"] and now - float(_cache["at"]) < _CACHE_TTL_SECONDS:
        return _cache["value"]  # type: ignore[return-value]

    m30 = _latest("MORTGAGE30US")
    m15 = _latest("MORTGAGE15US")
    t10 = _latest("DGS10")

    if m30 is None:
        result = {
            "rate_30": DEFAULT_ANNUAL_RATE,
            "rate_15": None,
            "treasury_10": None,
            "as_of": None,
            "source": "cost-model default (FRED unreachable)",
            "live": False,
        }
    else:
        result = {
            "rate_30": round(m30[1] / 100.0, 5),
            "rate_15": round(m15[1] / 100.0, 5) if m15 else None,
            "treasury_10": round(t10[1] / 100.0, 5) if t10 else None,
            "as_of": m30[0],
            "source": "Freddie Mac PMMS via FRED (MORTGAGE30US/15US, DGS10)",
            "live": True,
        }

    _cache["at"] = now
    _cache["value"] = result
    return result


def current_30yr_rate() -> float:
    """Convenience: the 30-yr rate as a decimal, live or default."""
    return float(get_mortgage_rates().get("rate_30") or DEFAULT_ANNUAL_RATE)
