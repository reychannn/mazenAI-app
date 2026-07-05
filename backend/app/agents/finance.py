"""Finance Agent — educational financial decision-support (scope section 5).

Boundary: does NOT approve loans, pull credit, recommend a specific lender, or
give final advice. It prepares the buyer for a licensed lender/MLO who makes every
binding decision. All figures come from the DETERMINISTIC cost model — Claude only
explains the numbers, never invents or recomputes them.

LangGraph node: ``run(state) -> dict``. Works WITHOUT an API key (falls back to a
templated summary of the computed numbers) so Finance is useful before a key exists.
"""
from __future__ import annotations

from typing import Any, Optional

from ..llm import call_claude
from ..state import AgentState, Flag
from ..finance import cost_model, fit_score, loan_limits, pathways, rates

# Documented assumption when the buyer hasn't stated a down payment.
_DEFAULT_DOWN_FRACTION = 0.20

SYSTEM_PROMPT = """\
You are the Finance agent for a Florida real-estate readiness platform. You are
educational decision-support ONLY: you do NOT approve loans, reject anyone, pull
credit, act as a mortgage broker, or recommend a specific lender. Every binding
number is set by a licensed lender/MLO.

You will be given a set of ALREADY-COMPUTED figures (cash-to-close, monthly PITI
ranges, eligible/ineligible financing pathways with reasons, and a Finance Fit
Score). Explain them in warm, plain language:
- Never invent, change, or recompute any number — use exactly what you are given.
- Present monthly cost and cash-to-close as RANGES (best / expected / worst),
  never a single false-precision figure.
- Show ineligible pathways WITH their reasons — never hide options.
- Note clearly that rates are runtime context to confirm with a licensed lender.
- Frame the deed doc-stamp as customarily seller-paid (not the buyer's cash-to-close).
End with the single most useful next step and which professional to talk to.
"""


def _num(v: Any) -> Optional[float]:
    return float(v) if isinstance(v, (int, float)) else None


def _flood_annual(property: dict[str, Any]) -> float:
    # A flood policy is material only inside a Special Flood Hazard Area.
    return 2500.0 if property.get("flood_sfha") else 0.0


def _compute(profile: dict[str, Any], property: dict[str, Any]) -> dict[str, Any]:
    """Run every deterministic model and return the full fi_context."""
    price = _num(property.get("price"))
    hoa_monthly = _num(property.get("hoa")) or 0.0
    program = "conventional"
    rate_ctx = rates.get_mortgage_rates()          # live FRED rate, or default
    rate30 = float(rate_ctx.get("rate_30") or cost_model.DEFAULT_ANNUAL_RATE)
    limits = loan_limits.miami_dade_limits()       # Miami-Dade conforming/FHA/VA
    result: dict[str, Any] = {
        "pathways": pathways.match_pathways(profile, property),
        "fit": fit_score.finance_fit_score(profile, property),
        "rates": rate_ctx,
        "loan_limits": limits,
        "assumptions": [],
    }
    if price and price > 0:
        down = round(price * _DEFAULT_DOWN_FRACTION, 2)
        loan = round(price - down, 2)
        rate_note = (
            f"live {rate30:.2%} (Freddie Mac, {rate_ctx.get('as_of')})"
            if rate_ctx.get("live") else f"{rate30:.2%} (default context)"
        )
        result["assumptions"].append(
            f"Assumed {_DEFAULT_DOWN_FRACTION:.0%} down (${down:,.0f}) at {rate_note} "
            f"— confirm the exact rate with a licensed lender."
        )
        result["price"] = price
        result["down_payment"] = down
        result["loan"] = loan
        result["loan_size"] = loan_limits.classify_loan_size(loan, limits)
        result["cash_to_close"] = cost_model.cash_to_close(price, down, loan, annual_rate=rate30)
        result["scenarios"] = cost_model.scenarios(
            price, down, rate30,
            assessed=price,
            flood_annual=_flood_annual(property),
            hoa_monthly=hoa_monthly,
            program=program,
        )
    else:
        result["assumptions"].append("No property selected yet — costs will compute once a property is chosen.")
    return result


def estimate(profile: dict[str, Any] | None, property: dict[str, Any] | None) -> dict[str, Any]:
    """Deterministic finance context (cost model + pathways + fit + live rates) for
    a property/profile, with no LLM call. Fast — used by the /finance-estimate
    endpoint so the property screen can show real numbers instantly."""
    return _compute(profile or {}, property or {})


def _flags(profile: dict[str, Any], property: dict[str, Any], ctx: dict[str, Any]) -> list[Flag]:
    flags: list[Flag] = []
    if not any(p["eligible"] for p in ctx["pathways"]):
        flags.append({"agent": "finance", "code": "no_viable_path", "title": "No standard financing path as framed",
                      "detail": "None of the standard programs fit the current profile as stated. A lender can explore alternatives.",
                      "severity": "high", "routing": "lender", "citation": None})
    if property.get("flood_sfha"):
        flags.append({"agent": "finance", "code": "flood_insurance_cost", "title": "Flood insurance required (SFHA)",
                      "detail": "This property is in a Special Flood Hazard Area, so lender-required flood insurance adds materially to the monthly cost.",
                      "severity": "high", "routing": "insurance", "citation": None})
    size = ctx.get("loan_size")
    if size and size.get("is_jumbo"):
        flags.append({"agent": "finance", "code": "jumbo_loan", "title": "Loan exceeds the conforming limit",
                      "detail": f"The estimated loan is above Miami-Dade's ~${size['conforming_one_unit']:,.0f} conforming limit, so it would be a jumbo loan (stricter terms). A lender can confirm.",
                      "severity": "medium", "routing": "lender", "citation": None})
    band = ctx["fit"]["band"]
    if band in ("Human or Lender Review", "Not Suitable As Framed"):
        flags.append({"agent": "finance", "code": "lender_review", "title": "Lender review recommended",
                      "detail": f"Finance Fit is '{band}' as framed — a lender should review the specifics before you rely on these numbers.",
                      "severity": "medium", "routing": "lender", "citation": None})
    return flags


def _templated_summary(ctx: dict[str, Any]) -> str:
    """Plain-text summary of the computed numbers, used when no API key is set."""
    lines: list[str] = []
    fit = ctx["fit"]
    lines.append(f"Finance Fit: {fit['score']}/100 ({fit['band']}).")
    rc = ctx.get("rates") or {}
    if rc.get("live"):
        lines.append(f"Rate context: {rc['rate_30']:.2%} 30-yr (Freddie Mac, as of {rc.get('as_of')}).")
    if "scenarios" in ctx:
        exp = ctx["scenarios"]["expected"]
        best = ctx["scenarios"]["best"]
        worst = ctx["scenarios"]["worst"]
        ctc = ctx["cash_to_close"]["total"]
        lines.append(
            f"Estimated monthly housing cost: ${best['monthly_total']:,.0f} – "
            f"${worst['monthly_total']:,.0f} (expected ${exp['monthly_total']:,.0f})."
        )
        lines.append(f"Estimated cash to close: ${ctc:,.0f} (excludes the seller-paid deed doc-stamp).")
    eligible = [p["name"] for p in ctx["pathways"] if p["eligible"]]
    if eligible:
        lines.append("Financing paths that may fit: " + ", ".join(eligible) + ".")
    lines.append("These are educational estimates — a licensed lender confirms every binding number.")
    return "\n".join(lines)


def run(state: AgentState) -> dict[str, Any]:
    """LangGraph node: compute deterministic finance figures and explain them."""
    profile = state.get("icp_profile") or {}
    property = state.get("current_property") or {}
    ctx = _compute(profile, property)
    flags = list(state.get("flags", []) or []) + _flags(profile, property, ctx)

    # Ask Claude to explain the computed numbers. If no key, fall back to a
    # templated summary so Finance still works.
    user_text = state.get("conversation_history", [{}])[-1].get("content", "") if state.get("conversation_history") else ""
    context_msg = (
        "Here are the computed figures to explain (do not change any number):\n"
        f"{ctx}\n\nThe buyer said: {user_text!r}"
    )
    try:
        answer = call_claude(SYSTEM_PROMPT, [{"role": "user", "content": context_msg}])
    except RuntimeError:
        answer = _templated_summary(ctx)

    return {"answer": answer, "fi_context": ctx, "flags": flags}
