"""Tests for the Legal rule engine + keyword retrieval — no API key required.

Run from backend/:  python -m pytest tests/test_legal_rules.py
"""
from __future__ import annotations

from app.legal import retrieval, rules


def _foreign_condo_context():
    return {
        "transaction_type": "BUY",
        "jurisdiction": "Miami-Dade, FL",
        "buyer_type": "foreign_national",
        "residency": "non_resident",
        "property_class": "Condominium",
    }


def test_applicable_domains_foreign_condo():
    domains = rules.applicable_domains(_foreign_condo_context())
    assert rules.SB264 in domains
    assert rules.FIRPTA in domains
    assert rules.CH718 in domains


def test_entity_purchase_triggers_fincen():
    ctx = {"buyer_type": "individual", "ownership_vehicle": "LLC", "property_class": "condo"}
    assert rules.FINCEN in rules.applicable_domains(ctx)


def test_hoa_class_triggers_ch720_not_ch718():
    ctx = {"property_class": "single_family"}
    domains = rules.applicable_domains(ctx)
    assert rules.CH720 in domains
    assert rules.CH718 not in domains


def test_has_minimum_inputs():
    assert rules.has_minimum_inputs(_foreign_condo_context()) is True
    missing = dict(_foreign_condo_context())
    missing.pop("property_class")
    assert rules.has_minimum_inputs(missing) is False


def test_keyword_fallback_surfaces_sb264_for_foreign_buyer():
    results = retrieval.keyword_fallback("foreign national buying a condo in Florida")
    assert results, "expected at least one match"
    law_types = {r["law_type"] for r in results}
    assert "sb264" in law_types
    # Every result carries a real citation (zero-hallucination contract).
    assert all(r["citation"] for r in results)


def test_keyword_fallback_empty_query():
    assert retrieval.keyword_fallback("") == []


def test_retrieve_falls_back_without_keys():
    # With no Pinecone/Voyage keys configured, retrieve() must use keyword_fallback.
    results = retrieval.retrieve("condominium milestone inspection SIRS")
    assert results
    assert any(r["law_type"] == "ch718" for r in results)
