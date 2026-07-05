"""Deterministic Florida cost model — fixed, auditable formulas.

CRITICAL: every function here is PURE. No model calls, no network, no I/O.
These are the numbers of record; Claude only *explains* what is computed here and
must never invent or recompute a figure. Everything is unit-testable without a key.

Rate/constant sources (cited so the math is auditable):
  * Mortgage doc-stamp: $0.35 per $100 of the note amount — FL DOR, FS 201.08.
  * Nonrecurring intangible tax: 0.20% (2 mills) of the loan — FS 199.133 / FS 199.
  * Deed doc-stamp: $0.70 per $100 of price — FS 201.02 (customarily SELLER-paid;
    surfaced as seller context, NEVER inside buyer cash-to-close).
  * Owner's title premium: FL OIR promulgated rate — $5.75/$1,000 to $100k, then
    $5.00/$1,000 to $1M (Fla. Admin. Code 69O-186.003).
  * Homeowner insurance: FL OIR county/type ranges; FL average ~$7,000–8,300/yr in
    2026 (vs ~$2,400 national). Default = midpoint.
  * Property tax: county effective (millage) rate × assessed value — county PA.
  * PMI/MIP: conventional PMI ~0.6%/yr of loan when LTV > 80% (Fannie/Freddie
    context); FHA annual MIP ~0.55%/yr (HUD ML). Estimates only — a lender sets the
    binding figure.

These are educational estimates. A licensed lender/MLO issues every binding number.
"""
from __future__ import annotations

# --------------------------------------------------------------------------- #
# Cited Florida constants
# --------------------------------------------------------------------------- #
MORTGAGE_DOC_STAMP_PER_100 = 0.35   # FS 201.08 — $0.35 / $100 of loan (buyer)
INTANGIBLE_TAX_RATE = 0.0020        # FS 199.133 — 0.20% of loan (buyer)
DEED_DOC_STAMP_PER_100 = 0.70       # FS 201.02 — $0.70 / $100 of price (seller)

# FL customary flat/estimate one-time buyer costs (FL customary ranges — midpoints)
APPRAISAL_FEE = 600.0               # FL customary $500–700
INSPECTION_FEE = 450.0             # FL customary $300–600
RECORDING_FEE = 180.0             # deed + mortgage recording, FS 28.24 estimate
LENDER_ORIGINATION_RATE = 0.0075   # ~0.75% of loan, FL customary (0.5–1%)

# FL homeowner insurance annual range (FL OIR, 2026) — used when unknown
INSURANCE_ANNUAL_LOW = 7000.0
INSURANCE_ANNUAL_HIGH = 8300.0
INSURANCE_ANNUAL_DEFAULT = (INSURANCE_ANNUAL_LOW + INSURANCE_ANNUAL_HIGH) / 2.0

# Default county effective property-tax rate (Miami-Dade effective ~1.0%) — county PA
COUNTY_EFFECTIVE_TAX_RATE_DEFAULT = 0.0100

# Default 30-yr rate CONTEXT (Freddie Mac/FRED, refreshed at runtime; confirm w/ lender)
DEFAULT_ANNUAL_RATE = 0.07
DEFAULT_TERM_YEARS = 30

# Mortgage-insurance annual rates (of loan), estimates only
CONVENTIONAL_PMI_ANNUAL_RATE = 0.006   # ~0.6%/yr when LTV > 80%
FHA_ANNUAL_MIP_RATE = 0.0055          # ~0.55%/yr
PMI_LTV_THRESHOLD = 0.80              # conventional PMI drops off at/below 80% LTV

# FL customary escrow / prepaid assumptions
RESERVE_MONTHS_INSURANCE = 2          # months of hazard premium held in escrow
RESERVE_MONTHS_TAX = 3               # months of property tax held in escrow
PREPAID_INTEREST_DAYS = 15           # ~half a month of per-diem interest


def monthly_payment(loan: float, annual_rate: float, term_years: int) -> float:
    """Fully-amortizing principal & interest payment (standard amortization).

    M = P * r(1+r)^n / ((1+r)^n - 1), with r the monthly rate and n the month count.
    A zero rate degenerates to straight-line P / n.
    """
    if loan <= 0:
        return 0.0
    n = int(term_years) * 12
    if n <= 0:
        return 0.0
    r = annual_rate / 12.0
    if r == 0:
        return round(loan / n, 2)
    factor = (1 + r) ** n
    return round(loan * r * factor / (factor - 1), 2)


def pmi_monthly(program: str, loan: float, price: float) -> float:
    """Monthly mortgage-insurance estimate by program and loan-to-value.

    Conventional carries PMI only while LTV > 80%. FHA carries annual MIP for the
    life of most loans. VA/USDA/cash/portfolio/DSCR carry no monthly PMI here
    (VA/USDA use an upfront funding/guarantee fee handled in closing costs).
    """
    if price <= 0 or loan <= 0:
        return 0.0
    ltv = loan / price
    prog = (program or "").lower()
    if prog == "fha":
        return round(loan * FHA_ANNUAL_MIP_RATE / 12.0, 2)
    if prog == "conventional" and ltv > PMI_LTV_THRESHOLD:
        return round(loan * CONVENTIONAL_PMI_ANNUAL_RATE / 12.0, 2)
    return 0.0


def fl_closing_costs(
    price: float,
    loan: float,
    *,
    insurance_annual: float = INSURANCE_ANNUAL_DEFAULT,
    county_rate: float = COUNTY_EFFECTIVE_TAX_RATE_DEFAULT,
    annual_rate: float = DEFAULT_ANNUAL_RATE,
) -> dict:
    """Itemized Florida one-time transaction costs.

    Returns every line separately so the breakdown is auditable. The deed doc-stamp
    is included as SELLER context (``deed_doc_stamp_seller``) and is NOT summed into
    the buyer's cash-to-close (see :func:`cash_to_close`). Optional keyword args let a
    caller override the FL default assumptions used for prepaids/reserves.
    """
    mortgage_doc_stamp = round(loan / 100.0 * MORTGAGE_DOC_STAMP_PER_100, 2)
    intangible_tax = round(loan * INTANGIBLE_TAX_RATE, 2)
    deed_doc_stamp_seller = round(price / 100.0 * DEED_DOC_STAMP_PER_100, 2)
    title = _fl_owners_title_premium(price)
    origination = round(loan * LENDER_ORIGINATION_RATE, 2)

    # Prepaids: first-year hazard premium collected at closing + prepaid interest.
    per_diem_interest = loan * annual_rate / 365.0
    prepaid_interest = round(per_diem_interest * PREPAID_INTEREST_DAYS, 2)
    prepaids = round(insurance_annual + prepaid_interest, 2)

    # Escrow reserves: a cushion of tax + insurance the servicer holds.
    monthly_tax = price * county_rate / 12.0
    monthly_ins = insurance_annual / 12.0
    reserves = round(
        monthly_tax * RESERVE_MONTHS_TAX + monthly_ins * RESERVE_MONTHS_INSURANCE, 2
    )

    return {
        "mortgage_doc_stamp": mortgage_doc_stamp,   # buyer — FS 201.08
        "intangible_tax": intangible_tax,          # buyer — FS 199.133
        "deed_doc_stamp_seller": deed_doc_stamp_seller,  # SELLER context — FS 201.02
        "title": title,                          # buyer — FL OIR promulgated
        "appraisal": APPRAISAL_FEE,               # buyer — FL customary
        "inspection": INSPECTION_FEE,            # buyer — FL customary
        "recording": RECORDING_FEE,              # buyer — FS 28.24
        "origination": origination,              # buyer — FL customary
        "prepaids": prepaids,                    # buyer — hazard + prepaid interest
        "reserves": reserves,                    # buyer — escrow cushion
    }


def _fl_owners_title_premium(price: float) -> float:
    """FL OIR promulgated owner's title-insurance premium (Fla. Admin. Code 69O-186)."""
    if price <= 0:
        return 0.0
    first_tier = min(price, 100_000.0)
    premium = first_tier / 1000.0 * 5.75
    if price > 100_000.0:
        second_tier = min(price, 1_000_000.0) - 100_000.0
        premium += second_tier / 1000.0 * 5.00
    if price > 1_000_000.0:
        premium += (price - 1_000_000.0) / 1000.0 * 2.50
    return round(premium, 2)


def cash_to_close(
    price: float,
    down_payment: float,
    loan: float,
    *,
    insurance_annual: float = INSURANCE_ANNUAL_DEFAULT,
    county_rate: float = COUNTY_EFFECTIVE_TAX_RATE_DEFAULT,
    annual_rate: float = DEFAULT_ANNUAL_RATE,
) -> dict:
    """Buyer cash-to-close = down payment + buyer closing costs + prepaids + reserves.

    The deed doc-stamp is deliberately EXCLUDED (seller-paid). Returns the itemized
    buyer breakdown and the total so the figure is fully auditable.
    """
    costs = fl_closing_costs(
        price,
        loan,
        insurance_annual=insurance_annual,
        county_rate=county_rate,
        annual_rate=annual_rate,
    )
    buyer_closing_items = {
        "mortgage_doc_stamp": costs["mortgage_doc_stamp"],
        "intangible_tax": costs["intangible_tax"],
        "title": costs["title"],
        "appraisal": costs["appraisal"],
        "inspection": costs["inspection"],
        "recording": costs["recording"],
        "origination": costs["origination"],
    }
    buyer_closing_costs = round(sum(buyer_closing_items.values()), 2)
    prepaids = costs["prepaids"]
    reserves = costs["reserves"]
    total = round(down_payment + buyer_closing_costs + prepaids + reserves, 2)
    return {
        "down_payment": round(down_payment, 2),
        "buyer_closing_costs": buyer_closing_costs,
        "closing_cost_detail": buyer_closing_items,
        "prepaids": prepaids,
        "reserves": reserves,
        "deed_doc_stamp_seller": costs["deed_doc_stamp_seller"],  # context only
        "total": total,
    }


def monthly_piti(
    price: float,
    loan: float,
    rate: float,
    term: int,
    assessed: float,
    county_rate: float,
    insurance_annual: float,
    flood_annual: float,
    hoa_monthly: float,
    pmi_monthly: float,
) -> dict:
    """Itemized monthly housing cost (PITI + HOA + flood + mortgage insurance).

    Every component is returned separately alongside the total. ``flood_annual``
    should be 0 unless the property sits in an SFHA / high flood zone.
    """
    principal_interest = monthly_payment(loan, rate, term)
    property_tax = round((assessed or 0.0) * county_rate / 12.0, 2)
    homeowner_insurance = round((insurance_annual or 0.0) / 12.0, 2)
    flood_insurance = round((flood_annual or 0.0) / 12.0, 2)
    hoa = round(hoa_monthly or 0.0, 2)
    pmi = round(pmi_monthly or 0.0, 2)
    total = round(
        principal_interest
        + property_tax
        + homeowner_insurance
        + flood_insurance
        + hoa
        + pmi,
        2,
    )
    return {
        "principal_interest": principal_interest,
        "property_tax": property_tax,
        "homeowner_insurance": homeowner_insurance,
        "flood_insurance": flood_insurance,
        "hoa": hoa,
        "pmi": pmi,
        "total": total,
    }


def scenarios(
    price: float,
    down_payment: float,
    annual_rate: float = DEFAULT_ANNUAL_RATE,
    term_years: int = DEFAULT_TERM_YEARS,
    *,
    assessed: float | None = None,
    county_rate: float = COUNTY_EFFECTIVE_TAX_RATE_DEFAULT,
    insurance_annual: float = INSURANCE_ANNUAL_DEFAULT,
    flood_annual: float = 0.0,
    hoa_monthly: float = 0.0,
    program: str = "conventional",
) -> dict:
    """Best / expected / worst side-by-side (vary rate, insurance, down payment).

    * expected: the base rate, insurance and down payment.
    * best: rate −0.50%, insurance at the FL low end, +2% down payment.
    * worst: rate +0.50%, insurance at the FL high end, −2% down payment.

    Rates are runtime context to confirm with a licensed lender, never a quote.
    """
    assessed = price if assessed is None else assessed

    def _case(rate: float, ins: float, dp: float) -> dict:
        dp = max(0.0, min(dp, price))
        loan = max(0.0, price - dp)
        pmi = pmi_monthly(program, loan, price)
        piti = monthly_piti(
            price, loan, rate, term_years, assessed, county_rate, ins,
            flood_annual, hoa_monthly, pmi,
        )
        ctc = cash_to_close(
            price, dp, loan,
            insurance_annual=ins, county_rate=county_rate, annual_rate=rate,
        )
        return {
            "annual_rate": round(rate, 5),
            "down_payment": round(dp, 2),
            "loan": round(loan, 2),
            "insurance_annual": round(ins, 2),
            "monthly_total": piti["total"],
            "monthly_detail": piti,
            "cash_to_close_total": ctc["total"],
        }

    dp_step = round(price * 0.02, 2)
    return {
        "best": _case(annual_rate - 0.005, INSURANCE_ANNUAL_LOW, down_payment + dp_step),
        "expected": _case(annual_rate, insurance_annual, down_payment),
        "worst": _case(annual_rate + 0.005, INSURANCE_ANNUAL_HIGH, down_payment - dp_step),
    }
