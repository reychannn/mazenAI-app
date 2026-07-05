"""Unit tests for the deterministic Persona scoring/classification.

These exercise persona_scoring.py in isolation — no network, no DB, no model.
They pin the band boundaries and the segment rules so the independent check on
the Persona Agent stays stable.
"""
from __future__ import annotations

from app.agents import persona_scoring as ps


# --- complexity_band boundaries ---------------------------------------------
def test_band_boundaries():
    assert ps.complexity_band(0) == "Low"
    assert ps.complexity_band(34) == "Low"
    assert ps.complexity_band(35) == "Moderate"
    assert ps.complexity_band(64) == "Moderate"
    assert ps.complexity_band(65) == "High"
    assert ps.complexity_band(84) == "High"
    assert ps.complexity_band(85) == "Professional Review"
    assert ps.complexity_band(100) == "Professional Review"


# --- compute_complexity by profile ------------------------------------------
def test_us_citizen_simple_is_low():
    profile = {
        "full_name": "Jane Doe",
        "us_status": "US citizen",
        "citizenship": "United States",
        "credit_band": "good",
        "use_type": "primary",
        "annual_income": 90_000,
    }
    score, drivers = ps.compute_complexity(profile)
    assert ps.complexity_band(score) == "Low"
    assert score <= ps._BAND_LOW_MAX
    assert isinstance(drivers, list)


def test_h1b_is_moderate_or_higher():
    # A realistic H-1B holder: work visa + non-US citizenship.
    profile = {
        "us_status": "H-1B",
        "citizenship": "India",
        "credit_band": "good",
        "use_type": "primary",
    }
    score, drivers = ps.compute_complexity(profile)
    assert score >= 35  # Moderate+
    assert ps.complexity_band(score) in ("Moderate", "High", "Professional Review")
    assert any("visa" in d.lower() for d in drivers)


def test_foreign_national_thin_credit_investment_is_high():
    profile = {
        "us_status": "non-resident foreign national",
        "citizenship": "Brazil",
        "credit_band": "thin/none",
        "use_type": "investment",
    }
    score, drivers = ps.compute_complexity(profile)
    assert ps.complexity_band(score) == "High"
    assert 65 <= score <= 84
    # The dominant residency driver must be recorded.
    assert any("residency" in d.lower() or "itin" in d.lower() for d in drivers)


def test_score_is_clamped_to_100():
    profile = {
        "us_status": "non-resident foreign national",
        "citizenship": "China",
        "credit_band": "thin/none",
        "use_type": "investment",
        "co_buyer": "spouse",
        "goal": "self-employed business owner buying a rental",
    }
    score, _ = ps.compute_complexity(profile)
    assert 0 <= score <= 100


def test_empty_profile_is_low():
    score, drivers = ps.compute_complexity({})
    assert ps.complexity_band(score) == "Low"


# --- classify_segment --------------------------------------------------------
def test_segment_foreign_buyer():
    profile = {
        "us_status": "non-resident foreign national",
        "citizenship": "Brazil",
        "use_type": "primary",
    }
    assert ps.classify_segment(profile) == "Foreign Buyer"


def test_segment_h1b_professional_beats_foreign():
    # Non-US citizen, but on a work visa -> H-1B Professional, not Foreign Buyer.
    profile = {"us_status": "H-1B", "citizenship": "India", "use_type": "primary"}
    assert ps.classify_segment(profile) == "H-1B Professional"


def test_segment_investor_and_str():
    investor = {"use_type": "investment", "goal": "long-term rental income"}
    assert ps.classify_segment(investor) == "Investor"

    str_investor = {"use_type": "investment", "goal": "short-term airbnb rental"}
    assert ps.classify_segment(str_investor) == "STR Investor"


def test_segment_luxury_by_income():
    profile = {
        "us_status": "US citizen",
        "citizenship": "United States",
        "annual_income": 1_200_000,
        "use_type": "primary",
    }
    assert ps.classify_segment(profile) == "Luxury Buyer"


def test_segment_retiree_and_family():
    retiree = {"us_status": "US citizen", "goal": "retire and downsize to a condo"}
    assert ps.classify_segment(retiree) == "Retiree"

    family = {"us_status": "US citizen", "goal": "relocating my family for work, need schools"}
    assert ps.classify_segment(family) == "Family Relocating"


def test_segment_commercial_out_of_scope():
    profile = {"goal": "buy a retail space / commercial building"}
    assert ps.classify_segment(profile) == "Commercial Buyer"


def test_segment_first_time_default():
    profile = {"us_status": "US citizen", "goal": "buy my first home"}
    assert ps.classify_segment(profile) == "First-Time Buyer"
