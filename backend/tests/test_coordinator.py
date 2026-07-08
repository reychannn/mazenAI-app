"""Tests for the autonomous transaction coordinator + professional matching.

No API key required — exercises the deterministic pathway pick, role selection,
fastest-responder matching, and templated draft assembly.

Run from backend/:  python -m pytest tests/test_coordinator.py
"""
from __future__ import annotations

from app import professionals
from app.agents import coordinator, finance

_EXPERTS = [
    {"id": "1", "role": "lender", "name": "Marisol", "firm": "BBM", "rating": 4.9, "response": "~2h"},
    {"id": "2", "role": "lender", "name": "David", "firm": "CGL", "rating": 4.7, "response": "~4h"},
    {"id": "3", "role": "agent", "name": "Yvette", "firm": "Bayfront", "rating": 4.9, "response": "~2h"},
    {"id": "4", "role": "title", "name": "Sofia", "firm": "Magic City", "rating": 4.9, "response": "~2h"},
    {"id": "5", "role": "inspector", "name": "Greg", "firm": "ClearView", "rating": 4.7, "response": "~6h"},
    {"id": "6", "role": "closing_attorney", "name": "Elena", "firm": "Marchetti", "rating": 4.9, "response": "~1 day"},
    {"id": "7", "role": "attorney", "name": "Raj", "firm": "Brickell", "rating": 4.8, "response": "~1 day"},
    {"id": "8", "role": "insurance", "name": "Carla", "firm": "Sunshine", "rating": 4.8, "response": "~3h"},
]


def test_response_hours_ordering():
    assert professionals._response_hours("~2h") < professionals._response_hours("~4h")
    assert professionals._response_hours("~4h") < professionals._response_hours("~1 day")
    assert professionals._response_hours("On demand") < professionals._response_hours("This week")


def test_match_picks_fastest_then_rating():
    picks = professionals.match(["lender"], _EXPERTS)
    assert len(picks) == 1
    assert picks[0]["name"] == "Marisol"  # ~2h beats ~4h


def test_required_roles_conditional_on_flags():
    base = professionals.required_roles()
    assert "attorney" not in base and "insurance" not in base
    full = professionals.required_roles(legal_domains=["sb264"], flood_sfha=True)
    assert "attorney" in full and "insurance" in full


def test_pick_pathway_routes_to_profile():
    prop = {"price": 850000, "type": "condo"}
    foreign = finance.estimate({"us_status": "Foreign national (non-resident)", "use_type": "primary"}, prop)
    assert coordinator._pick_pathway(foreign)["key"] == "foreign_national"
    investor = finance.estimate({"us_status": "US citizen", "use_type": "investment"}, prop)
    assert coordinator._pick_pathway(investor)["key"] == "dscr"
    standard = finance.estimate({"us_status": "US citizen", "use_type": "primary", "credit_band": "good"}, prop)
    assert coordinator._pick_pathway(standard)["key"] == "conventional"


def test_templated_drafts_cover_every_assignment():
    prof = {"full_name": "Wei Chen", "us_status": "Foreign national"}
    prop = {"address": "1451 Brickell Ave #2201", "type": "condo", "price": 850000}
    pathway = {"key": "foreign_national", "name": "Foreign national", "handoff": "specialty_lender"}
    assigns = professionals.match(["lender", "agent", "title"], _EXPERTS)
    drafts = coordinator._templated_drafts(prof, prop, pathway, assigns)
    assert len(drafts) == len(assigns)
    for d in drafts:
        assert d["subject"] and d["body"]
        assert "1451 Brickell Ave #2201" in d["body"] or "Brickell" in d["subject"]


def test_platform_fee_capped():
    # 490 activation + 0.25% success fee capped at 2500.
    assert coordinator._platform_fee(100000) == 490.0 + 250.0
    assert coordinator._platform_fee(5000000) == 490.0 + 2500.0
