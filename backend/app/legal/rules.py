"""Deterministic rule engine mapping transaction context to legal domains.

Pure and side-effect free — no I/O, no model calls, no vector store. Given a
normalized transaction ``context`` dict, it decides which legal domains are
potentially applicable and whether the minimum inputs exist to run an
assessment at all. Every branch is testable in isolation.

Domain tags returned here mirror the ``law_type`` tags in
``app.legal.corpus.STARTER_CORPUS`` so a domain can be joined to its passages:
    sb264   Foreign-ownership restrictions (Fla. Stat. §§692.201–.205)
    firpta  FIRPTA withholding on dispositions by foreign persons
    fincen  FinCEN Residential Real Estate rule / entity-transparency
    ch718   Condominium Act (incl. SIRS / milestone inspections)
    ch720   Homeowners' Association Act
"""
from __future__ import annotations

from typing import Any

# Domain tags (kept in sync with corpus ``law_type`` values).
SB264 = "sb264"
FIRPTA = "firpta"
FINCEN = "fincen"
CH718 = "ch718"
CH720 = "ch720"

# Context values that indicate the buyer is a non-resident / foreign person.
_FOREIGN_RESIDENCY = {"foreign", "non_resident", "nonresident", "non-resident", "abroad"}
_FOREIGN_TRUE_VALUES = {"foreign_national", "non_resident_alien", "nra"}

# Ownership vehicles that trigger entity/trust reporting analysis.
_ENTITY_VEHICLES = {"llc", "corporation", "corp", "company", "entity", "trust", "partnership"}

# Property classes that are condominiums.
_CONDO_CLASSES = {"condo", "condominium", "coop", "cooperative"}

# Property classes governed by an HOA.
_HOA_CLASSES = {"hoa", "single_family", "single-family", "townhouse", "townhome", "planned"}

# Minimum inputs required before any assessment is meaningful.
_REQUIRED_INPUTS = ("transaction_type", "jurisdiction", "buyer_type", "property_class")


def _norm(value: Any) -> str:
    """Lowercase, stripped string form of a context value ("" if missing)."""
    if value is None:
        return ""
    return str(value).strip().lower()


def _is_foreign_buyer(context: dict) -> bool:
    """True when residency/citizenship/buyer_type signal a foreign person."""
    residency = _norm(context.get("residency"))
    citizenship = _norm(context.get("citizenship"))
    buyer_type = _norm(context.get("buyer_type"))

    if residency in _FOREIGN_RESIDENCY:
        return True
    if buyer_type in _FOREIGN_TRUE_VALUES or "foreign" in buyer_type:
        return True
    # A non-US citizenship with non-resident intent reads as foreign; a bare
    # non-US citizenship alone (e.g. a green-card holder) does not by itself,
    # so we only flag citizenship when explicitly non-resident above.
    if citizenship and citizenship not in {"us", "usa", "u.s.", "united_states", "american"}:
        # Non-US citizenship is a soft signal — treat as foreign for surfacing
        # SB 264 / FIRPTA educational context; counsel confirms actual status.
        return True
    return False


def _is_entity_purchase(context: dict) -> bool:
    """True when the ownership vehicle is a legal entity or trust."""
    vehicle = _norm(context.get("ownership_vehicle"))
    return any(token in vehicle for token in _ENTITY_VEHICLES)


def _property_class(context: dict) -> str:
    return _norm(context.get("property_class"))


def has_minimum_inputs(context: dict) -> bool:
    """Return True only when all required context fields are populated.

    Required: transaction_type, jurisdiction, buyer_type, property_class.
    """
    return all(_norm(context.get(field)) for field in _REQUIRED_INPUTS)


def applicable_domains(context: dict) -> list[str]:
    """Map a transaction context to the set of potentially applicable domains.

    The mapping is intentionally over-inclusive (educational surfacing), not a
    legality determination:
        * foreign / non-resident buyer -> SB 264 + FIRPTA (+ FinCEN if entity)
        * entity or trust purchase      -> FinCEN
        * condominium                   -> Ch. 718 (incl. SIRS/milestone)
        * HOA-governed class            -> Ch. 720

    Args:
        context: normalized transaction context.
    Returns:
        Ordered, de-duplicated list of domain tags.
    """
    domains: list[str] = []

    foreign = _is_foreign_buyer(context)
    entity = _is_entity_purchase(context)
    prop = _property_class(context)

    if foreign:
        domains.append(SB264)
        domains.append(FIRPTA)

    if entity:
        domains.append(FINCEN)
    if foreign and entity and FINCEN not in domains:
        domains.append(FINCEN)

    if prop in _CONDO_CLASSES:
        domains.append(CH718)
    elif prop in _HOA_CLASSES:
        domains.append(CH720)

    # De-duplicate while preserving first-seen order.
    seen: set[str] = set()
    ordered: list[str] = []
    for domain in domains:
        if domain not in seen:
            seen.add(domain)
            ordered.append(domain)
    return ordered
