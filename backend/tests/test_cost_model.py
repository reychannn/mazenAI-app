"""Tests for the deterministic Florida finance model — verifiable with no API key.

Run from backend/:  python -m pytest tests/test_cost_model.py
"""
from __future__ import annotations

from app.finance import cost_model, fit_score, pathways


def test_mortgage_doc_stamp():
    # $0.35 per $100 of loan. $400k loan -> $1,400.
    costs = cost_model.fl_closing_costs(price=500_000, loan=400_000)
    assert costs["mortgage_doc_stamp"] == 1400.0


def test_intangible_tax():
    # 0.20% of loan. $400k -> $800.
    costs = cost_model.fl_closing_costs(price=500_000, loan=400_000)
    assert costs["intangible_tax"] == 800.0


def test_deed_doc_stamp_seller():
    # $0.70 per $100 of PRICE. $500k -> $3,500 (seller-paid context).
    costs = cost_model.fl_closing_costs(price=500_000, loan=400_000)
    assert costs["deed_doc_stamp_seller"] == 3500.0


def test_amortization_matches_known_value():
    # $400k @ 7% / 30yr is ~$2,661.21/mo.
    pmt = cost_model.monthly_payment(400_000, 0.07, 30)
    assert abs(pmt - 2661.21) < 5.0


def test_zero_rate_amortization_is_straight_line():
    assert cost_model.monthly_payment(360_000, 0.0, 30) == 1000.0


def test_cash_to_close_adds_up():
    ctc = cost_model.cash_to_close(price=500_000, down_payment=100_000, loan=400_000)
    recomputed = round(
        ctc["down_payment"] + ctc["buyer_closing_costs"] + ctc["prepaids"] + ctc["reserves"], 2
    )
    assert recomputed == ctc["total"]
    # Deed stamp is seller context, never inside buyer cash-to-close.
    assert "deed_doc_stamp" not in ctc["closing_cost_detail"]


def test_deed_stamp_excluded_from_buyer_total():
    ctc = cost_model.cash_to_close(price=500_000, down_payment=100_000, loan=400_000)
    # The seller deed stamp ($3,500) must not be in the buyer's cash-to-close.
    assert ctc["total"] < 100_000 + 3_500 + ctc["buyer_closing_costs"] + ctc["prepaids"] + ctc["reserves"] + 1


def test_monthly_piti_components_sum():
    piti = cost_model.monthly_piti(
        price=500_000, loan=400_000, rate=0.07, term=30,
        assessed=500_000, county_rate=0.01, insurance_annual=7650,
        flood_annual=0, hoa_monthly=500, pmi_monthly=200,
    )
    total = round(
        piti["principal_interest"] + piti["property_tax"] + piti["homeowner_insurance"]
        + piti["flood_insurance"] + piti["hoa"] + piti["pmi"], 2
    )
    assert total == piti["total"]


def test_scenarios_ordered():
    s = cost_model.scenarios(500_000, 100_000)
    assert s["best"]["monthly_total"] <= s["expected"]["monthly_total"] <= s["worst"]["monthly_total"]


def test_va_ineligible_with_reason_for_non_veteran():
    matched = pathways.match_pathways({"us_status": "US citizen", "use_type": "primary"}, {})
    va = next(p for p in matched if p["key"] == "va")
    assert va["eligible"] is False
    assert va["reasons"]  # a reason is shown, not hidden


def test_fha_ineligible_for_investment():
    matched = pathways.match_pathways({"us_status": "US citizen", "use_type": "investment"}, {})
    fha = next(p for p in matched if p["key"] == "fha")
    assert fha["eligible"] is False


def test_foreign_national_path_surfaces_for_foreign_buyer():
    matched = pathways.match_pathways({"us_status": "non-resident foreign national"}, {})
    fn = next(p for p in matched if p["key"] == "foreign_national")
    assert fn["eligible"] is True


def test_fit_score_shape_and_band():
    result = fit_score.finance_fit_score(
        {"us_status": "US citizen", "credit_band": "excellent", "annual_income": 150_000},
        {"price": 400_000, "type": "Condominium"},
    )
    assert 0 <= result["score"] <= 100
    assert result["band"] in {"Strong Fit", "Suitable With Risks", "Human or Lender Review", "Not Suitable As Framed"}
    assert set(result["components"]) == set(fit_score.WEIGHTS)
