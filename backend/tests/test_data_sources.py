"""Tests for the finance data-source layers (FRED rates, loan limits).

Pure/offline by default. The live-network checks are marked and skip cleanly
when a source is unreachable, so CI never flakes on gov API downtime.

Run from backend/:  python -m pytest tests/test_data_sources.py
"""
from __future__ import annotations

import pytest

from app.finance import loan_limits, rates


def test_parse_latest_skips_missing():
    csv = "observation_date,MORTGAGE30US\n2026-06-25,6.49\n2026-07-02,.\n"
    # Last real value is 6.49 (the trailing '.' row is skipped).
    assert rates._parse_latest(csv) == ("2026-06-25", 6.49)


def test_parse_latest_empty():
    assert rates._parse_latest("observation_date,X\n") is None


def test_classify_loan_size_jumbo():
    limits = {"conforming_one_unit": 806_500, "fha_one_unit": 524_225}
    small = loan_limits.classify_loan_size(400_000, limits)
    big = loan_limits.classify_loan_size(1_200_000, limits)
    assert small["is_jumbo"] is False
    assert big["is_jumbo"] is True
    assert big["over_fha_limit"] is True


def test_miami_dade_limits_shape():
    lim = loan_limits.miami_dade_limits()
    assert lim["county"] == "Miami-Dade"
    assert lim["fips"] == "12086"
    assert lim["conforming_one_unit"] > 0 and lim["fha_one_unit"] > 0
    assert "VA" in lim["va_note"]


@pytest.mark.parametrize("series", ["MORTGAGE30US"])
def test_fred_live_rate(series):
    """Live smoke test — skips if FRED is unreachable."""
    r = rates.get_mortgage_rates(force=True)
    if not r.get("live"):
        pytest.skip("FRED unreachable")
    assert 0.0 < r["rate_30"] < 0.20  # a sane mortgage-rate decimal
    assert r["as_of"]
