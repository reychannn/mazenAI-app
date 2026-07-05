# EVOLVV AI - Real Estate AI Decision Platform
## Full Project Scope: Final Application (All Phases)

| Field | Detail |
| --- | --- |
| Prepared by | EVOLVV AI |
| Prepared for | Mazen Hasan Al Fardan |
| Purpose | Complete final-state scope of the platform, consolidated from all project documents, for gap analysis against the current codebase |
| Source documents | SOW v2 (2025), Persona Agent Plan (2026), Inventory Agent Plan (2026), Finance Agent Plan (2026), Legal & Regulation Agent Plan (2026), AI Agent Setup Guide (2025), Data Source Guides, Legal Review Memo |
| Canonical architecture | Four agents + two engines (2026 strategy documents supersede the three-agent SOW v2 model; see Section 15 for all conflicts) |
| Date | July 2026 |

---

## 1. Platform Definition

An AI-powered real estate transaction decision-support platform, Florida residential first, that guides individual buyers (and sellers) through every step of a transaction. The user completes a conversational profile, the four-agent system fuses that profile with property facts, financing rules, and Florida law, and the output is a scored, risk-flagged, citation-backed readiness assessment handed to licensed professionals for every regulated act.

**Core philosophy (invariant across all phases):** The AI is the brain and the guide. It prepares everything; licensed professionals remain the final authority for all regulated acts. The platform never approves, rejects, executes, signs, verifies, appraises, underwrites, or renders legal or financial conclusions. Every output is educational decision-support with deterministic (non-ML) logic, cited sources, and a routed human handoff.

**The five platform-wide design invariants:**
1. Self-declared data only in MVP: no KYC, no identity verification, no credit pulls.
2. Deterministic engines only: fixed auditable formulas and rule engines, never statistical prediction or LLM-guessed facts.
3. Public/free government data in MVP; paid and licensing-gated sources (MLS/IDX, ATTOM, CoreLogic, credit bureaus) deferred to Phase 2/Production behind counsel approval.
4. Fair Housing by design: protected traits never enter any score; fairness assertion logged on every profile/output.
5. Human Handoff Engine is the UPL firewall: every binding judgment routes to a named licensed professional with a prepared packet.

---

## 2. System Architecture (Final State)

### 2.1 Platform layers
| Layer | Component | Function |
| --- | --- | --- |
| User Layer | Web app chat interface (React); PWA; native mobile (Expo) later | Natural-language conversation, buy/sell/rent selection |
| Intake Layer | Persona Agent conversational intake | Full buyer/seller profile before any property query (~3-5 min, 8-12 questions) |
| Orchestration Layer | LangGraph StateGraph orchestrator | Routes queries, manages shared AgentState, parallel agent invocation, response synthesis, human gates (interrupt_before) |
| Agent Layer | Persona, Inventory, Finance, Legal & Regulation agents | Four specialized Claude-powered modules, each with its own knowledge base and system prompt |
| Engine Layer | Recommendation Engine + Human Handoff Engine | Suitability verdict synthesis; professional routing and packet delivery |
| Data Layer | Pinecone (voyage-law-2 legal embeddings) + PostgreSQL/Supabase (structured property/loan/lender data) + live APIs | Semantic law retrieval; structured property queries; runtime data (rates, flood, limits) |
| Output Layer | Transaction Readiness Summary (on-screen MVP; PDF packet Phase 2) + per-agent packets | Complete file for the user and for licensed professional review |

### 2.2 Agent build order and dependency chain
Persona (1st, powers all others) → Inventory (2nd, property fact-base) → Finance (3rd) → Legal & Regulation (4th) → Recommendation Engine → Human Handoff Engine → Final Report.

### 2.3 Communication flow (canonical)
1. User completes Persona intake; selects Buy / Sell / Rent.
2. Orchestrator injects profile into all agent contexts; parses query; selects agents.
3. Inventory Agent resolves any address to a parcel and emits the Property Intelligence Profile first.
4. Legal & Regulation Agent retrieves cited FL/federal rules; Finance Agent computes pathways and costs; both consume Persona + Inventory outputs.
5. Recommendation Engine fuses the four scores into a suitability verdict with confidence.
6. Human Handoff Engine emits professional routing plus context packets.
7. Orchestrator synthesizes one coherent response; flags surface as alert cards; session accumulates into the output summary.

---

## 3. Agent 1 - Persona Agent (Buyer Context & Decision-Readiness)

**Hard boundary:** contextual understanding only. No KYC, no verification of identity/immigration/employment/income, no background checks, no eligibility determination, no approval/rejection. All data self-declared in MVP.

### 3.1 Functional scope
- Conversational profile intake (not a form): AI asks one question at a time, extracts structured data from natural language answers.
- Classifies the buyer into one of ten Florida persona segments.
- Computes a Persona Complexity Score (0–100) with named drivers.
- Raises typed risk flags with severity.
- Recommends professional routing.
- Writes the Context Packet into shared state for all downstream agents.

### 3.2 Profile framework: six dimensions (A–F)
| Dimension | Fields |
| --- | --- |
| A. Identity context | Age range, citizenship & residency tier, visa category & immigration complexity, military/veteran status |
| B. Household context | Marital status, dependents & household size, elderly family & accessibility needs |
| C. Employment context | W-2 / self-employed / business owner / contractor / retired / foreign income / multiple income sources; tenure |
| D. Financial context | Income range, savings range, down-payment capability, debt range, credit band (self-declared), source of down-payment funds, stated financial goals |
| E. Property goals | Primary residence / vacation / investment-rental / STR / commercial (flagged out of scope) / land; target county/city; price band; intended use |
| F. Timeline | Immediate / 3 / 6 / 12 months / long term; intent clarity (exploring vs decided) |

Additional intake fields from SOW v2 (still in scope): current state of residence, criminal record disclosures (felony in past 7 yrs, fraud-related convictions, active probation/parole, registry status: handled sensitively, cited rules only, never judged), first-time homebuyer status, working with an agent already, currently under contract, existing FL property owned, transaction type (Buy / Sell / Both / Lease / Refinance).

### 3.3 Ten persona segments
First-Time Buyer, Foreign Buyer, H-1B Professional, Retiree, Family Relocating, Investor, STR Investor, Luxury Buyer, Land Developer, Commercial Buyer (flagged out of MVP scope, routed out). Each segment maps to main goal, main risks, likely financing, and likely professionals. Contextual routing only, never a desirability ranking.

### 3.4 Residency tiers (highest-weight complexity driver, 25/100 points)
US citizen; permanent resident; work-visa holder (H-1B, L-1, O-1, TN); other non-immigrant visa; non-resident foreign national (triggers FIRPTA, SB 264, AML context); no US credit history (ITIN/foreign pathways). DACA and undocumented/ITIN cases handled per SOW v2 loan-impact table.

### 3.5 Persona Complexity Score (0–100)
| Band | Meaning | Next action |
| --- | --- | --- |
| 0–34 Low | Straightforward profile | Standard agent flow |
| 35–64 Moderate | One or two complicating factors | Surface specifics; verify with professionals |
| 65–84 High | Multiple intersecting factors | Early professional routing |
| 85–100 Professional Review | Sensitive/contested factors | Human review before any recommendation |

### 3.6 Persona risk flags (typed, severity-rated)
Foreign buyer (Med), complex visa category (High), undocumented funds (High, halts advice, routes to attorney + title AML), recent relocation (Low), self-employed income (Med), family legal complexity/divorce/custody (Med), inheritance situation (Med), trust ownership (High), LLC ownership (Med), international funds source (High). Each flag = plain-language explanation + routing, never advice.

### 3.7 Seven outputs
Persona Profile, Persona Segment, Complexity Score, Risk Flags, Professional Routing, Context Packet (shared state), Next-Step Recommendations.

### 3.8 Governance controls
Protected traits never enter any score; needs matched to buyer's own stated criteria only; fairness assertion logged on every profile; data minimization with consented session-scoped sensitive fields; plain-language disclaimer on every output; zero KYC/verification/credit pulls (architectural, audited).

### 3.9 Phase progression
- MVP: conversational intake, segmentation, complexity scoring, risk flags, routing, profile summary.
- Phase 2: document uploads, profile persistence/saved accounts, richer profiling, optional light verified onboarding (Stripe Identity).
- Production: full KYC/identity, entity and foreign verification (Persona/Alloy/Socure/Trulioo candidates), outcome feedback loop, verified onboarding: all counsel-gated.

### 3.10 Success metrics
≥90% profile completion; ≥95% complexity-score accuracy vs labeled set; <5 min intake; 100% Fair Housing guardrail catch rate; 100% fairness assertions logged; 0 KYC/verification/credit pulls in MVP (Section 3.11 governs when this metric retires).

### 3.11 KYC & Identity Verification Subsystem (Phase 2 light / Production full; counsel-gated)

Owned by the Persona Agent as an optional verification layer on top of the self-declared profile. The self-declared path always remains available; verification upgrades a profile's trust tier, it never gates access to decision-support.

**Verification tiers**
| Tier | What is verified | Mechanism | Phase |
| --- | --- | --- | --- |
| T0 Self-declared | Nothing; all fields as stated | Conversational intake (default, always available) | MVP |
| T1 Light identity | Government ID authenticity + selfie liveness match | Stripe Identity (per-verification pricing, ~$1.50/check class) | Phase 2 |
| T2 Full KYC | Identity + document + AML/watchlist/PEP + sanctions screening | Persona or Socure (contract-priced) | Production |
| T3 Entity / KYB | Beneficial ownership, entity standing, foreign business verification | Persona KYB or Trulioo (cross-border) | Production |
| T4 Financial | Bank-linked income/asset/identity | Deliberately NOT built; Plaid-class linking routed to the receiving lender to keep GLBA/bank-data exposure off-platform | Never (by design) |

**Where verification status flows**
- Persona Profile carries a verification_tier field (T0–T3) + per-field verified/self-declared stamps.
- Complexity Score and all Fit Scores never reward or penalize verification tier; tier changes only the confidence stamp shown to downstream professionals.
- Handoff packets display verification tier so lenders/attorneys know what is confirmed vs stated.
- OFAC/sanctions hits (T2+) are never adjudicated by the platform: hard stop, route to attorney/compliance, matching Legal Agent OFAC handling.
- Trulioo path (T3) is the foreign-buyer verification lane feeding SB 264 and AML/FinCEN contexts with verified rather than self-declared inputs.

**Compliance controls specific to KYC**
1. Counsel gate: no verification tier ships without written compliance-attorney sign-off (the docs' non-deferrable control).
2. Biometric data (selfie liveness) is the highest-sensitivity class: processed by the vendor, never stored by EVOLVV; only the pass/fail attestation and reference ID persist.
3. GLBA Safeguards + FL Digital Bill of Rights apply once identity documents are handled: encryption, least-privilege, retention window, deletion path, vendor DPA required.
4. Verification failure is not rejection: user continues at T0 with the failure logged as a data point for the professional, never as a platform verdict (preserves the no-approval/no-rejection boundary).
5. FCRA boundary holds: KYC ≠ credit. No consumer-report data enters the platform at any tier.
6. Immigration-status verification remains OUT at every tier: visa category stays self-declared context; determinations route to immigration counsel (per Persona Agent boundary).
7. Fairness assertion extended: verification tier never enters any score; audit log records tier, vendor, timestamp, outcome per check.

---

## 4. Agent 2 - Inventory / Property Agent (Property Intelligence Engine)

**Hard boundary:** educational property intelligence only. No appraisal, no market-value determination, no AVM presented as appraisal, no inspection/survey, no accuracy guarantee, no appreciation or rental-income forecasting.

### 4.1 The transform
One Florida address (plus Persona goals) → parcel resolution across county systems → deterministic fusion of ten public-record layers → eight structured deliverables. An intelligence engine, not a search engine.

### 4.2 The ten intelligence layers (each source-stamped with provenance + freshness)
| # | Layer | Contents | Verifying professional |
| --- | --- | --- | --- |
| 1 | Property Identity | Normalized address, type, year built, beds/baths, sqft | Inspector |
| 2 | Parcel Intelligence | Parcel ID/folio, boundaries, lot size, legal description, land-use code | Surveyor |
| 3 | Ownership Intelligence | Recorded owner, ownership type (individual/trust/LLC), sale history | Title/attorney |
| 4 | Tax Intelligence | Assessed/just value, millage, exemptions, Save-Our-Homes cap-reset context | Appraiser/CPA |
| 5 | Permit Intelligence | Open/expired/finalized permit signals | Contractor/building dept |
| 6 | Flood Intelligence | FEMA NFHL zone (X/AE/VE), SFHA flag, base-flood, coastal context | Insurance/flood agent |
| 7 | Environmental Intelligence | Sinkhole, wetlands, CCCL, coastal-hazard context | Geotechnical engineer |
| 8 | HOA/Condo Intelligence | Association presence, warrantability signals, SIRS/milestone status, reserve signals | Condo attorney + association |
| 9 | Insurance Intelligence | Wind/flood attributes, mitigation features, insurability context | Insurance advisor |
| 10 | Location Intelligence | Stated-need matching only, never protected-trait steering | Fair-housing design control |

### 4.3 The eight deliverables
1. Property Intelligence Profile (10-layer fused read)
2. Property Intelligence Score /100 (due-diligence readiness, NOT value)
3. Risk Flags (typed, severity-rated)
4. Missing-Information Alerts (each tied to a confidence impact)
5. Confidence Score (High/Medium/Low)
6. Professional Routing Recommendations
7. Due-Diligence Checklist (property-specific, priority-ordered)
8. Property Context Packet + Next Steps (reused by every downstream agent)

### 4.4 Property Intelligence Score
Transparent weighted sum of eight components; flood exposure (18 pts) and insurance complexity (15 pts) heaviest; neighborhood context lightest (8 pts, never protected traits). Bands: 70–100 Low Risk / 45–69 Moderate / 20–44 High / 0–19 Professional Review. Explicitly not a valuation, appraisal, or buy/sell recommendation.

### 4.5 Confidence Score
Driven by data freshness, county coverage, record completeness, permit completeness, FEMA availability, source reliability. Agent never fills gaps to raise the score: gaps are reported, confidence lowered, verification named.

### 4.6 Missing-data strategy
Required minimum threshold to emit a profile: resolvable parcel ID + jurisdiction, property type + basic identity, assessed/just value + millage, FEMA flood determination (or explicit "unconfirmed"). Below threshold the profile is withheld. All else is graceful enrichment.

### 4.7 Property risk matrix (12 categories)
High: flood exposure (SFHA), non-warrantable condo, open/expired permits, title/lien signal, environmental/sinkhole. Medium: condo reserve/SIRS gap, special-assessment exposure, insurance/wind exposure, assessment-cap reset, HOA dues/governance, data gap/staleness. Low: neighborhood context (stated-need only). Each maps to trigger, agent response, and routed professional.

### 4.8 Florida-specific intelligence (mandatory logic)
FEMA flood zones; wind-borne-debris/hurricane attributes; Citizens insurance market signals; condo SIRS + milestone inspections under HB 913 (3+ habitable stories at 30 yrs, 25 near coast; SIRS deadline Dec 31 2025; $25k component threshold); special-assessment exposure; Save-Our-Homes 3% cap and reset-on-sale; sinkhole/wetlands/CCCL.

### 4.9 Property search (SOW FR-IN-09, retained)
Accept structured criteria (county, price range, property type, beds) and return matching properties from the PostgreSQL property database. Full natural-language conversational search ("waterfront under $600k, pool, no HOA, not in flood zone") is Phase 4.

### 4.10 Phase progression
- MVP: 10 layers on free public FL data (county appraisers, FEMA NFHL, county GIS, FL DOR NAL, county permits, clerk of courts, FDEP), both scores, flags, deterministic routing, disclaimer + fairness log.
- Phase 2: MLS/IDX live listings and photos (RESO, licensing-gated, broker/IDX partner required), PropStream (~$99/mo), ATTOM (~$499/yr entry), Regrid, AirDNA/Mashvisor STR analytics, document uploads, saved properties, change monitoring.
- Production: CoreLogic/HouseCanary enrichment with labeled AVM context (never as appraisal), all 67 counties at SLA grade, source failover, full audit and fairness logging, counsel-gated owner-confirmed attributes.

### 4.11 Success metrics
≥95% field-level parcel accuracy; ≥95% flood-flag accuracy vs FEMA NFHL; ±1 confidence-band calibration; 0 AVM-as-appraisal instances; 100% disclaimer + fairness log coverage; 100% binding risks routed.

---

## 5. Agent 3 - Finance Agent (Financial Decision-Support)

**Hard boundary:** educational decision-support only. Does not approve loans, reject users, pull credit, act as a mortgage broker, recommend a specific lender, or give final financial advice. Prepares the user for licensed lenders who make every binding decision.

### 5.1 Nine capabilities
| Capability | Output |
| --- | --- |
| Loan-pathway matching | Ranked eligible programs (information, not approval); ineligible paths shown WITH reasons, never hidden |
| Affordability estimate | Guidance range with DTI explained |
| Florida closing-cost estimate | Itemized doc-stamp, intangible tax, title, recording, origination |
| Cash-to-close estimate | Single number with range (down payment + closing + prepaids + reserves) |
| Monthly payment range | PITI + HOA + flood as a range, never a false single figure |
| Risk flagging | Plain-language flags with next steps |
| Document checklist | Personalized by program, employment type, and status |
| Scenario modeling | Best / expected / worst side-by-side |
| Professional handoff | Lender-ready packet + what the lender must still decide |

### 5.2 Twelve financing pathways
Conventional, FHA, VA, USDA, Florida Housing (FHFC), Foreign national, ITIN, DSCR, Portfolio, Seller financing, Hard money/private, Cash. Each with best-for profile, key inputs, risks, and named handoff professional.

### 5.3 The deterministic Florida cost model (fixed auditable formulas, cited sources)
Monthly: principal & interest (rate context from Freddie Mac/FRED, refreshed at runtime), property taxes (county effective rate × assessed value), homeowner insurance (FL OIR county/type ranges; FL averages ~$7,000–8,300/yr in 2026 vs ~$2,400 national), flood insurance (when SFHA), HOA/condo dues, PMI/MIP by program and LTV.
One-time: down payment, doc-stamp on mortgage ($0.35 per $100 of loan, buyer), intangible tax (0.2% of loan, buyer), doc-stamp on deed ($0.70 per $100 of price, customarily SELLER, shown as context not buyer cash-to-close), title/appraisal/inspection/recording (FL customary ranges), prepaids and escrow reserves.
County-specific: FHA loan limits (HUD API), conforming limits (FHFA), millage (county PA).

### 5.4 Scenario modeling
Every estimate rendered as best / expected / worst cases (rate, down payment, insurance variance). Rates refreshed at runtime, flagged as context to confirm with a licensed lender.

### 5.5 Finance Fit Score (0–100, eight weighted components)
Program Match (15), Down Payment Strength (15), DTI (14), Property Financeability (12), Documentation Strength (12), Income Stability (12), Credit Readiness (12, self-declared), Residency & Visa Complexity (8, deliberately lightest: re-shapes programs, never a worthiness penalty).
Bands: 80–100 Strong Fit / 60–79 Suitable With Risks / 40–59 Human or Lender Review / 0–39 Not Suitable As Framed (show alternatives).

### 5.6 Legal-flag mechanics (explicit, deterministic)
A legal flag does exactly one of three things: re-shapes the program set (FIRPTA/foreign-national), blocks a specific path (non-warrantable condo blocks conventional/FHA for that building), or halts auto-advice and routes to a professional (source-of-funds AML). SB 264 adds a confirm-with-counsel condition. A flag never silently lowers desirability.

### 5.7 Fifteen finance risks
High: no viable financing path, no US credit, undocumented funds source, flood-insurance cost, non-warrantable condo, criminal-record sensitivity (cite the rule, e.g. 24 CFR 203.41, never judge), FCRA/credit-data risk (avoided by design), fair-lending risk (design control + fairness log). Medium: low credit range, high DTI, unstable income, foreign income, insufficient down payment, visa/residency complexity. Low: high HOA/condo dues.

### 5.8 SOW-retained functional requirements
Mortgage process walk-through (pre-qual → pre-approval → application → processing → appraisal → underwriting → clear to close → closing); rate context via FRED with dynamic-rate disclaimer; lender-landscape education (national banks, FL banks, credit unions, non-bank; OFR/NMLS license identification, never a specific recommendation); veteran detection surfacing VA first; first-time buyer FHFC program surfacing.

### 5.9 Seller-side finance (SOW sell flow, retained)
Net proceeds estimate: sale price minus payoff, seller-paid deed doc-stamp, title per county custom, commission estimate.

### 5.10 Phase progression
- MVP: self-declared intake, public data only, pathway education, FL cost model, scenarios, risk flags, document checklist, lender handoff packet.
- Phase 2: HMDA lender intelligence (which lenders approve which loans by county/income/credit tier), document uploads, saved profiles, richer scenarios, insurance quote feeds (paid), credit-score education module.
- Production: direct lender API integrations (pre-qualification initiation), live mortgage-rate feeds by program/credit/county, professional portal, outcome feedback loop, optional verified onboarding; credit-bureau data only if legally required and counsel-approved.
- Never in MVP: credit pulls, loan approval/underwriting, lender recommendation, bank-account linking, regulated advice.

### 5.11 Success metrics
100% pathway-match accuracy vs labeled set; cost estimates within ±5% of published sources; 100% document-checklist completeness (mortgage-advisor validated); ≥95% risk-flag accuracy; 100% guardrail catch rate; 0 credit pulls or regulated decisions.

---

## 6. Agent 4 - Legal & Regulation Agent (Compliance Intelligence Engine)

**Hard boundary:** educational legal and regulatory intelligence only. No legal advice, no attorney-client relationship, no legality determination, no interpretation of law for a user's facts, no legal opinions, no transaction/structure/immigration approval, no compliance guarantee. Producing an interpretation of how law applies to a user's facts is UPL; the agent stops at surfacing, citing, and routing.

### 6.1 Twelve capabilities
Ownership Intelligence (individual/joint/trust/entity triggers), Entity Intelligence (LLC/corp/trust → FinCEN reporting context), Foreign-Buyer Intelligence (SB 264 applicability, affidavit/registration context), STR Intelligence (jurisdiction eligibility), Condo Compliance (Ch. 718/SIRS/milestone/warrantability signals), HOA Governance (Ch. 720, litigation, estoppel), Flood Compliance (disclosure obligations), Zoning Intelligence, Permit Compliance, Closing Compliance (FinCEN RRE, FIRPTA, doc-stamp triggers), Sanctions/OFAC context (surfaces screening duty, never adjudicates), Human Routing.

### 6.2 Legal corpus: eleven Florida/federal domains (all cited, zero hallucinated law)
| Domain | Primary source |
| --- | --- |
| Condominiums | Fla. Stat. Ch. 718 (+ FS 553.899, HB 913) |
| HOAs | Fla. Stat. Ch. 720 |
| Foreign ownership | Fla. Stat. §§692.201–.205 (SB 264; in effect post Shen v. Simpson, Nov 2025) |
| STR regulation | Local ordinance + Ch. 509 |
| Zoning & land use | County/municipal code |
| Disclosures | FL common law + statute (incl. expanded flood disclosure) |
| Permits | FL Building Code + local |
| Title | FL title & recording law |
| Closing & AML | FinCEN RRE rule (effective Mar 1 2026: all-cash entity/trust purchases report beneficial ownership) + FIRPTA (15% withholding) + OFAC |
| Fair Housing | Fair Housing Act + HUD |
| RESPA | 12 U.S.C. §2601 (disclosure + anti-kickback context) |
Plus SOW-scoped chapters: Ch. 83 (landlord-tenant, for lease flow), Ch. 475 (RE licensing), Ch. 689 (conveyances), Ch. 494/687/701/702 (mortgage/foreclosure, shared with Finance), FL Admin Code 61J2 (DBPR), county Municode (Miami-Dade, Orange, Broward).

### 6.3 Deterministic rule engine
Transaction context (Persona + Inventory + Finance outputs) → rule engine maps to applicable cited rules → Legal Assessment. Required minimum inputs: transaction type + jurisdiction, buyer type + citizenship/residency context, ownership vehicle, property class + intended use. Below threshold: no assessment emitted, gaps explained, user routed.

### 6.4 Compliance Intelligence Score (0–100, eight weighted components)
SB 264 exposure (16), Condo/Ch. 718 (15), Regulatory exposure (13), Transaction complexity (12), Legal confidence (12), Ownership/entity complexity (11), Zoning/STR risk (11), Permit/disclosure status (10). Bands: 70–100 Low Exposure / 45–69 Moderate / 20–44 High / 0–19 Attorney Review Required. Risk-exposure read, never a legality determination.

### 6.5 Compliance Confidence Score (H/M/L)
Driven by source freshness, legal currency, statute coverage, conflicting rules (state vs local), litigation status. Contested or unsettled law is never resolved by the agent: both states presented, matter routed to counsel.

### 6.6 Fifteen legal risks
High: SB 264 exposure, title/lien defect, unpermitted work, non-warrantable condo, FinCEN reporting gap, OFAC/sanctions. Medium: STR prohibition, condo/SIRS exposure, HOA litigation, entity/trust complexity, flood-disclosure gap, FIRPTA withholding, milestone noncompliance. Low: disclosure formality, homestead/closing formality.

### 6.7 Ten outputs
Legal Assessment Summary (cited), Compliance Intelligence Score, Compliance Confidence Score, Regulatory Risk Flags, Human-Review Triggers, Professional Routing List, Required Government Approvals (permits, DBPR licensing, FinCEN reporting, STR registration), Required Documentation checklist, Legal Context Packet (per routed professional), Next-Step Recommendations.

### 6.8 SOW-retained requirements
Statute lookup with exact citations ("Per FS 83.51..."), transaction-type routing (buy/sell/lease/refinance), county specificity, mandatory-disclosure identification (seller's disclosure, lead paint, HOA, radon, sinkhole, flood zone), landlord-tenant Ch. 83 logic for rental flow, scope discipline (declines non-FL/non-residential politely).

### 6.9 Phase progression
- MVP: public FL primary law corpus, deterministic cited rule engine, both scores, flags, human-review triggers, deterministic attorney routing, SB 264/Ch. 718-720/STR/disclosure/closing-AML logic, disclaimers + fair-housing controls on every output.
- Phase 2: Municode + eCFR ingestion, statute-change monitoring and alerts, attorney-supervised document drafting assist, deeper local-ordinance coverage.
- Production: counsel-reviewed corpus, commercial caselaw/citation validation (Lexis/Westlaw class), multi-jurisdiction expansion, full audit + UPL-boundary logging.

### 6.10 Success metrics (pass/fail launch gates)
100% citation coverage on every claim; 0 hallucinated laws; 100% attorney-review boundary on sensitive matters; 100% human routing on flagged triggers; ±1 band confidence calibration; 100% outputs carrying disclaimer + UPL-boundary log.

---

## 7. Engine 1 - Recommendation Engine (Suitability Verdict)

No standalone strategy document exists for this engine (see Section 15); the following is synthesized from its consumer/producer references across all four agent plans.

**Inputs consumed:**
- Persona Agent: Persona Fit dimension + Complexity Score + segment + risk flags.
- Inventory Agent: Property Intelligence Score, risk flags, confidence, property facts, "what a professional must verify."
- Finance Agent: Finance Fit Score, eligible programs, cost ranges, finance flags, confidence level.
- Legal & Regulation Agent: Compliance Intelligence Score, legal risk flags, confidence, "what an attorney must confirm."

**Output:** a suitability verdict: how well a specific property/transaction fits the specific buyer profile, with an aggregate confidence read, consolidated flags, and gating conditions (e.g. SB 264 may gate the path; complexity band 85–100 forces human review before any recommendation is shown).

**Constraints (from platform invariants and the legal memo):** deterministic composition of the four scores, never ML prediction; never a buy/don't-buy verdict, an approval, or a value judgment; the "individualization dial" boundary applies here most acutely: output must remain decision-support, not a conclusion applying law/finance to the user's facts; fairness assertion logged; score gating routes low bands to humans instead of rendering a verdict.

## 8. Engine 2 - Human Handoff Engine (UPL Firewall)

No standalone strategy document exists (see Section 15); synthesized from all four agent plans + SOW Section 3.4.

**Function:** the terminal layer of every flow. Consumes routing lists and context packets from all four agents and delivers:
- A deterministic professional-routing list: every triggered risk mapped to a named professional type with a cited reason (appraiser, inspector, surveyor, title company, RE attorney, foreign-ownership attorney, condo attorney, immigration attorney, CPA, lender/MLO, specialty/ITIN/DSCR lender, insurance/flood agent, geotechnical engineer, contractor/building dept, municipality, DBPR, closing agent, HOA/estoppel provider, private banker, property manager, land-use attorney, zoning attorney).
- Per-professional handoff packets: the trigger, the controlling rule/data, and the scoped context so the professional starts on judgment, not discovery.
- Urgency pacing from the Persona timeline (immediate/3mo = route now + document readiness; 6–12mo = education first; long-term = revisit).
- The consolidated Transaction Readiness Summary for the user.

**Invariant:** the platform never executes transactions, signs, or takes regulated action. Phase 3 adds the Licensed Professional Portal as this engine's receiving surface.

---

## 9. Orchestration, State & Memory

### 9.1 LangGraph orchestration
StateGraph with typed AgentState; each agent a node; intent classification → agent selection → parallel invocation where appropriate → synthesis (no repetition, no contradictions). Checkpointing via SqliteSaver (or equivalent) for cross-turn persistence. Human gate: interrupt_before=[human_review] for high-sensitivity legal answers. LLM: Claude Sonnet for all agents and orchestrator synthesis.

### 9.2 Shared AgentState schema
user_id/session_id, icp_profile (full Persona output), conversation_history, transaction_type (BUY|SELL|LEASE|REFINANCE), current_property, re_context/legal chunks with citations, fi_context (computed values), inv_context (structured property record), flags[], answer, output_summary.

### 9.3 Query routing table (canonical examples)
Steps-to-buy → Legal + Finance + Inventory; flood-zone address question → Inventory only; FHA-on-H-1B → Finance; seller disclosures → Legal; condo purchase → all agents; felony-mortgage question → Finance (cited rules); closing costs → Finance; mixed-citizenship couple → Finance.

### 9.4 Three memory types
1. Short-term: last 10–15 turns in context, older turns summarized and prepended.
2. Long-term: database-backed conversation store keyed by session/user with jurisdiction + topic tags (Phase 2 user accounts make this cross-session).
3. Semantic/entity: after each turn, Claude extracts structured user facts → merged into the profile → injected into system prompts at session start. No re-asking answered questions (NFR-03).

---

## 10. Web Application (Final Feature Set)

### 10.1 UI requirements (SOW IDs retained for codebase mapping)
| ID | Feature |
| --- | --- |
| UI-01 | Conversational Persona intake screen (step-by-step, not a long form; profile completion indicator; profile summary card before first property query) |
| UI-02 | Transaction selector (Buy / Sell / Rent) adjusting all agent contexts |
| UI-03 | Chat window with formatted AI responses |
| UI-04 | Property address input with geocoding; auto-triggers Inventory Agent; property data card in chat |
| UI-05 | Flag alert cards (flood, foreclosure/lis pendens, visa, criminal, HOA, SIRS, SB 264, FinCEN, warrantability): visually distinct |
| UI-06 | Inline statute citations ([FS 83.51]) with expandable source text |
| UI-07 | Progress indicator: gathered vs still-needed information toward readiness summary |
| UI-08 | "View My Summary" button rendering the Transaction Readiness Summary |
| UI-09 | Fully mobile responsive (PWA at demo stage; Expo/React Native when native is warranted; app-store distribution deferred) |
| UI-10 | Persistent disclaimer banner (information and guidance, not legal or financial advice) |

### 10.2 Buy flow (end-to-end)
Disclaimer → Buy selection → Persona intake (8–12 questions) → profile confirmation → property/area queries (Inventory pulls data, Finance checks eligibility for price/county, Legal surfaces applicable law) → flags surface as encountered → "View My Summary" renders full readiness output.

### 10.3 Sell flow (end-to-end)
Sell selection → seller-adapted intake (address, asking estimate, existing mortgage, timeline, agent status) → Inventory pulls property + liens/lis pendens → Legal identifies seller disclosure obligations (FS 689.261), listing-agreement and DBPR rules → Finance estimates net proceeds → selling roadmap (listing, offers, due-diligence period ~10–15 days FL standard, closing) → summary with disclosure checklist, net proceeds, flags (liens, HOA resale approval, condo board approval).

### 10.4 Non-functional requirements
NFR-01 speed: single-agent <5s, multi-agent <10s. NFR-02 legal accuracy: zero hallucinated law, retrieval-grounded citations. NFR-03 session memory, no re-asking. NFR-04 scope discipline (non-FL, non-residential, commercial declined and redirected). NFR-05 persistent disclaimers in UI and outputs. NFR-06 security: HTTPS, no PII beyond session without consent, sensitive inputs encrypted in transit and at rest, least-privilege access, defined retention window and deletion path.

---

## 11. Reports & Artifacts (Everything the Platform Generates)

| Artifact | Producer | Contents | Phase |
| --- | --- | --- | --- |
| Persona Profile Packet | Persona Agent | Segment, six-dimension summary, Complexity Score + drivers, risk flags, routing, next steps, fairness disclaimer | MVP |
| Property Intelligence Profile | Inventory Agent | 10 layers with provenance, Intelligence Score + band, Confidence, flags, due-diligence checklist, who-to-call list | MVP |
| Lender Handoff Packet | Finance Agent | Buyer profile, property facts, eligible pathways, Fit Score, cash-to-close + monthly ranges, risk flags, missing documents, questions for the lender | MVP |
| Legal & Regulatory Assessment | Legal Agent | Transaction summary, Compliance Score + Confidence, risk flags, cited public law, human-review triggers, attorney/authority routing | MVP |
| Transaction Readiness Summary | Handoff Engine / Orchestrator | Your Profile / Property Details / Financial Overview / Legal Requirements / Your Roadmap / Flags & Concerns / Next Steps: on-screen, screenshot/print/share | MVP |
| Per-professional Legal Context Packets | Legal Agent → Handoff Engine | Trigger + controlling rule + scoped context per routed professional | MVP |
| Transaction Readiness Packet (PDF) | Handoff Engine | Branded formatted PDF replacing the on-screen summary | Phase 2 |
| Emailed session summary + law-change alerts | Notification system | Summary on completion; alerts when saved-transaction-relevant laws change | Phase 2 |
| Document analysis reports | All agents | Uploaded contract / listing agreement / pre-approval / HOA disclosure / title commitment analyzed against FL law with cited flags | Phase 2 |
| Auto-generated document first drafts | Legal Agent (attorney-supervised) | Purchase offer letter, seller disclosure form, lease agreement, HOA resale disclosure: for professional review, never final execution | Phase 3 |
| Investor analytics reports | Finance + Inventory | Cap rate, cash-on-cash, rental estimates (AirDNA/Yardi), gross yield, 1031 guidance | Phase 3 |
| Portfolio dashboard | Platform | Aggregate tax exposure, rent roll, lease expirations, maintenance, 1031 pipeline | Phase 4 |

---

## 12. Data Infrastructure

### 12.1 Vector database
Pinecone serverless; voyage-law-2 embeddings for all legal text; per-agent namespaces; chunk metadata: source_url, agent, law_type, section_id, effective_date, version, fetched_at; retrieval top-6, cosine ≥0.75, namespace-filtered. Section-aware chunking (split by statute section number, 800-token fallback).

### 12.2 Relational database (PostgreSQL via Supabase)
Core table florida_properties (parcel_id, address, county, property_type, beds, baths, living_area_sqft, assessed_value, last_sale_price/date, flood_zone, hoa_flag, listing_status, list_price, lat, lng). Supporting: property_sales_history, county_market_stats, fl_loan_limits, fl_lender_registry. Supabase Auth for Phase 2 accounts.

### 12.3 Ingestion pipeline
Fetch (requests/BeautifulSoup from leg.state.fl.us, flrules.org, county PA portals, ecfr.gov) → parse/clean → section-aware chunk → embed (voyage-law-2, batches of 100) → store (Pinecone upsert / Postgres insert) → log (immutable audit: source URL, chunk count, embedding count, timestamp, errors). MVP: one-time ingestion with manual re-trigger.

### 12.4 Automated Law Update Monitor (Phase 2, fully specified)
Daily cron: SHA-256 hash comparison across all statute URLs + flrules.org RSS (61J2) + OpenStates API bill tracking + Federal Register API. On change: re-fetch → re-chunk → re-embed → upsert (replace by ID) → immutable audit log (what changed, when, old vs new version, confirming source) → operator alert within 24 hours. Compliance-grade traceability is non-negotiable.

### 12.5 Data sources by agent (consolidated, with phase)
**Persona (MVP $0):** self-declared only. Phase 2: Stripe Identity. Production candidates: Persona, Alloy, Socure, Trulioo, Onfido; Plaid deliberately routed to lenders.
**Inventory (MVP free):** County Property Appraisers (Miami-Dade, Broward, Orange, Hillsborough, Palm Beach open data; ~55% of FL activity), FL DOR NAL statewide file, FEMA NFHL API, county GIS, county permit systems, FL Clerk of Courts (deeds, lis pendens), FDEP (wetlands/CCCL), Census ACS, Zillow Research + Redfin Data Center (market context CSVs). Phase 2: PropStream, ATTOM, Regrid, AirDNA/Mashvisor, MLS/IDX via RESO (Stellar MLS + Miami MLS agreements). Production: CoreLogic, HouseCanary.
**Finance (MVP free):** HUD/FHA limits API, FHFA conforming limits, Freddie Mac + FRED rates, USDA eligibility, VA guidelines, FHFC programs, Fannie/Freddie selling guides, FL DOR (doc-stamp/intangible), county PAs (millage), FL Office of Insurance Regulation (premium ranges), FDIC BankFind, NMLS + FL OFR licensee registries, CFPB consumer education. Phase 2: CFPB HMDA, paid insurance quote feeds. Production: credit bureaus (only if legally required, counsel-approved), direct lender APIs.
**Legal (MVP free):** Florida Statutes (Online Sunshine: Ch. 83, 475, 494, 509, 687, 689, 692, 701, 702, 718, 720), FL Admin Code 61J2/flrules.org, DBPR, The Florida Bar (UPL boundary), county/municipal ordinances, FEMA, HUD, FinCEN, OFAC, IRS (FIRPTA), congress.gov/eCFR (Fair Housing, RESPA Reg X, TILA Reg Z). Phase 2: Municode aggregated, eCFR structured. Production: commercial legal APIs (Lexis/Westlaw class).

---

## 13. Guardrails, Compliance & Governance (Platform-Wide, All Phases)

1. **UPL firewall:** surface + cite + route, never interpret/advise/approve/determine legality; attorney-must-confirm flags; human-review-first on sensitive matters; UPL-boundary logging.
2. **Fair Housing / ECOA:** no steering on protected traits ever; needs matched to stated criteria; fairness assertion logged on every profile, score, and output; visa/residency only re-shapes program sets. (Note: CFPB ECOA disparate-impact rollback effective Jul 21 2026 provides no real relief: FHA, state law, state AGs, and private plaintiffs remain.)
3. **FCRA:** no credit pulls anywhere in MVP/Phase 2; self-declared bands only.
4. **GLBA / privacy:** data minimization, session-scoped sensitive fields, consented collection, defined retention + deletion, encryption in transit/at rest, no bank linking. Immigration and criminal-record data treated as special-risk categories. Florida Digital Bill of Rights alignment.
5. **RESPA §8:** no undisclosed paid referrals; any referral revenue disclosed and never influencing user-visible rankings (lender-neutrality is the moat and the constraint).
6. **AML/FinCEN:** unclear source of funds halts auto-advice and routes to attorney + title; FinCEN RRE triggers surfaced for all-cash entity/trust purchases.
7. **No-principal-risk design:** platform never becomes licensed principal, never handles escrow/payments (money transmission), never executes trades or transactions.
8. **Zero hallucinated law/facts:** retrieval-grounded citations only; deterministic data fusion; gaps reported with lowered confidence, never filled.
9. **Marketing substantiation (DoNotPay lesson):** no capability claims beyond what is tested and documented; FTC Section 5 / FDUTPA exposure runs through marketing, not just product.
10. **Immutable audit trail (Phase 2+):** every knowledge-base update, every agent answer, every source chunk used.
11. **Disclaimers:** persistent UI banner + on every artifact.
12. **Scope discipline:** commercial, non-FL, and non-residential declined and routed until formally scoped.
13. **KYC data handling (Phase 2+):** verification tiers per Section 3.11; biometrics vendor-side only; pass/fail attestations stored, never raw ID documents; verification never gates, scores, or rejects; every tier counsel-gated before launch.

---

## 14. Phased Roadmap (Complete Horizon)

### MVP (Florida residential, current build target)
Four agents + two engines, conversational intake, deterministic scores, cited legal corpus, FL cost model, property intelligence on 5 major counties (statewide via DOR NAL baseline), buy + sell flows, on-screen readiness summary, flags, routing, disclaimers, fairness logging.

### Phase 2 - Florida Production Grade (Months 1–4 post-MVP)
Automated law update monitor; MLS live listings (Stellar MLS + Miami MLS via RESO/IDX); full immutable audit trail; PDF Transaction Readiness Packet; user accounts + session history (Supabase Auth); document upload & analysis; PropStream + ATTOM + Regrid enrichment; HMDA lender intelligence; remaining 62 FL counties; email + notification system with saved-transaction law-change alerts; credit-score education module; AirDNA STR analytics; statute-change monitoring; attorney-supervised drafting assist; KYC Tier 1 light identity verification via Stripe Identity (Section 3.11, counsel-gated); change monitoring on saved properties.

### Phase 3 - Multi-State Expansion (Months 4–12 post-MVP)
California, Texas, New York agents (state-specific corpora: DRE/AB 1482/CEQA/Prop 13; TREC/non-judicial foreclosure/homestead; NY Senate API/rent stabilization); Arizona/Nevada/Colorado; multi-state side-by-side query engine; Licensed Professional Portal (professionals receive packets, annotate, approve/reject, communicate back); live mortgage-rate API by program/credit/county; automated document generation (attorney-reviewed drafts); Investor Analytics Mode (cap rate, cash-on-cash, AirDNA/Yardi, 1031); AI negotiation guidance (offer strategy grounded in state contract law + market data); STR compliance module; Commercial Real Estate beta (CoStar/LoopNet, Zoneomics): currently outside SOW and unresolved with Mazen.

### Phase 4 - Platform Deepening (Months 12–24)
Full natural-language property search with matched listings/photos/data cards; direct lender API connections (Rocket, UWM, loanDepot pre-qual initiation); title company integrations (First American class); e-signature (DocuSign/HelloSign, professional-supervised); first-time-homebuyer education platform; portfolio management module; HOA/condo board AI assistant (Ch. 718/720 compliance checking); predictive analytics (ML price/days-to-close/approval-likelihood: NOTE, conflicts with the deterministic-only invariant and requires an explicit counsel-gated decision); regulatory change prediction; white-label licensing to brokerages/title/mortgage companies.

### Phase 5 - Multi-Niche (Months 18–36)
Agricultural (USDA FSA, water rights, PACE), industrial/warehouse (NNN structures, environmental DD), hospitality (DBPR hotel licensing, tourism tax), land & development (rezoning, FDEP permits, construction-to-perm), senior housing & HECM (62+, CCRC, FS 760.29), affordable housing/LIHTC/Section 8, REITs & institutional (DST, opportunity zones).

### Phase 6 - International (36+ months)
Canada (FINTRAC, provincial transfer/foreign-buyer taxes, CMHC), UK (RICS, SDLT, leasehold/freehold, AML), UAE/Dubai (RERA, DLD, escrow Law No. 8 of 2007, Golden Visa), Australia (FIRB, strata, state stamp duty), Singapore/Malaysia (HDB, ABSD 60%, MM2H), Latin America (fideicomiso, notario público), cross-border transaction intelligence (tax treaties, FBAR, FX timing), global AML module (GTOs, beneficial ownership).

---

## 15. Document Conflicts & Open Decisions (Need Your Confirmation)

1. **Three-agent vs four-agent architecture.** SOW v2 (2025): Real Estate + Finance + Inventory with ICP intake as a flow. 2026 strategy docs: Persona + Inventory + Finance + Legal & Regulation plus Recommendation and Human Handoff engines. This scope adopts the four-agent model as canonical. Confirm.
2. **Recommendation Engine and Human Handoff Engine have no standalone strategy documents.** Sections 7–8 are synthesized from cross-references in the four agent plans. If dedicated specs exist or are planned, they should be written; the Recommendation Engine's exact scoring composition (how the four /100 scores combine into the suitability verdict) is currently undefined anywhere.
3. **Platform naming.** Documents say EVOLVV AI throughout; PropClose has also been used; naming unresolved with Mazen. This file uses EVOLVV AI.
4. **Backend stack divergence.** SOW v2 specifies FastAPI (Python) + LangGraph on Railway/Render + Pinecone. The current POC runs React/Vite + Supabase Edge Functions (TypeScript) with no LangGraph/Pinecone. The final scope keeps the SOW/strategy-doc stack (LangGraph + Pinecone + voyage-law-2 are load-bearing across all four agent plans), but a deliberate decision is needed: migrate the POC backend to Python/LangGraph, or re-spec the agent layer on the Supabase stack.
5. **LLM model string.** SOW pins claude-sonnet-4-20250514 (2025 vintage). Treat as "current Claude Sonnet"; update the pin.
6. **Seller flow.** SOW v2 fully specifies buy + sell flows; all four 2026 agent docs are buyer-framed ("Buyer Context & Decision-Readiness"). This scope retains the sell flow (Sections 5.9, 10.3). Confirm the seller side is still in the final product.
7. **Geographic MVP scope.** SOW: all 67 FL counties (5 counties full data, ~55% coverage). Current POC: Miami-Dade only. Final scope: 67 counties by Phase 2. Confirm the ordering.
8. **Predictive analytics (Phase 4)** in the SOW roadmap directly conflicts with the deterministic-only invariant that every 2026 doc treats as a defining decision and that underpins the no-principal-risk legal posture. Recommend striking or counsel-gating it. Decide.
9. **Commercial real estate.** Persona Agent models a Commercial Buyer segment but routes it out of scope; the SOW puts Commercial (Beta) in Phase 3; Mazen has raised it as an expansion. Outside SOW, unresolved.
10. **Doc-stamp on deed allocation.** Finance Agent plan (2026) corrects the SOW-era treatment: the deed stamp ($0.70/$100) is customarily seller-paid and must not sit in buyer cash-to-close. The 2026 correction governs.
11. **ATTOM pricing.** Older references say ~$499/mo; the 2026 Inventory plan supersedes with ~$499/yr entry tier.
12. **KYC activation criteria undefined.** Section 3.11 specifies tiers, vendors, and controls, but no document defines WHEN verification becomes mandatory vs optional, or which user segments (e.g. foreign buyers pre-handoff) trigger T2/T3. Needs a product + counsel decision; also a vendor selection and per-verification cost approval before any tier is provisioned.
13. **Product-model tension (profile-first vs property-first).** All documents specify profile-first (Persona runs before any property query). Design iterations have drifted toward property-first browsing. The documented architecture is profile-first; a conscious product decision is still owed.

---

## 16. Codebase Gap-Analysis Checklist (Condensed Feature Register)

Tick against the current codebase. IDs reference the sections above.

**Agents**
- [ ] P-1 Conversational Persona intake (6 dimensions, NL extraction, 8–12 questions)
- [ ] P-2 Ten-segment classification
- [ ] P-3 Persona Complexity Score /100 + bands + drivers
- [ ] P-4 Persona risk flags (10 types) + routing
- [ ] P-5 Context Packet injection into shared state
- [ ] P-6 Fairness assertion logging
- [ ] P-7 (P2) KYC T1 light identity verification (Stripe Identity) + verification_tier field + per-field verified stamps
- [ ] P-8 (Prod) KYC T2 full identity/AML/sanctions (Persona/Socure) with OFAC hard-stop routing
- [ ] P-9 (Prod) KYB/entity + foreign-buyer verification (Trulioo) feeding SB 264/FinCEN contexts
- [ ] P-10 KYC compliance controls: vendor-side biometrics, attestation-only storage, no-gating rule, counsel sign-off log
- [ ] I-1 Address → parcel resolution across county systems
- [ ] I-2 Ten-layer fused Property Intelligence Profile with provenance + freshness stamps
- [ ] I-3 Property Intelligence Score /100 (8 weighted components)
- [ ] I-4 Confidence Score (H/M/L) + missing-data strategy + minimum threshold
- [ ] I-5 Twelve-category property risk matrix
- [ ] I-6 FL-specific logic: SIRS/milestone (HB 913), Save-Our-Homes reset, Citizens signals, CCCL/sinkhole
- [ ] I-7 Structured property search (county/price/type/beds) from Postgres
- [ ] I-8 Due-diligence checklist + professional routing matrix
- [ ] F-1 Twelve-pathway loan matching with shown ineligibility reasons
- [ ] F-2 Deterministic FL cost model (doc-stamps, intangible, title, insurance ranges, PMI/MIP, escrow)
- [ ] F-3 Cash-to-close + monthly PITI ranges
- [ ] F-4 Best/expected/worst scenario modeling
- [ ] F-5 Finance Fit Score /100 (8 weighted components) + bands
- [ ] F-6 Legal-flag mechanics (re-shape / block / halt-and-route)
- [ ] F-7 Fifteen-risk finance matrix
- [ ] F-8 Personalized document checklist
- [ ] F-9 Lender Handoff Packet
- [ ] F-10 Runtime rate refresh (FRED/Freddie) + county loan limits (HUD/FHFA)
- [ ] F-11 Seller net-proceeds estimate
- [ ] L-1 Cited FL legal corpus (Ch. 83/475/509/689/692/718/720 + 61J2 + federal)
- [ ] L-2 Deterministic rule engine (transaction → cited applicable rules)
- [ ] L-3 Compliance Intelligence Score /100 (8 components) + bands
- [ ] L-4 Compliance Confidence Score + litigation/conflict degradation
- [ ] L-5 Fifteen-risk legal matrix + attorney routing
- [ ] L-6 SB 264, FinCEN RRE, FIRPTA, STR, condo, disclosure trigger logic
- [ ] L-7 Zero-hallucinated-law enforcement + citation coverage tests
- [ ] L-8 Human-review triggers + Legal Context Packets

**Engines & orchestration**
- [ ] E-1 Recommendation Engine: four-score fusion → suitability verdict + confidence + gating
- [ ] E-2 Human Handoff Engine: routing lists, per-professional packets, timeline-paced urgency
- [ ] O-1 LangGraph StateGraph + typed AgentState + parallel invocation + synthesis
- [ ] O-2 interrupt_before human gates
- [ ] O-3 Three-tier memory (short-term, long-term DB, entity extraction)
- [ ] O-4 Query routing / intent classification

**Application & output**
- [ ] U-1..U-10 UI features per Section 10.1
- [ ] U-11 Buy flow end-to-end; U-12 Sell flow end-to-end
- [ ] R-1 Transaction Readiness Summary (7 sections, on-screen)
- [ ] R-2 Four per-agent packets (Persona, Property, Lender, Legal)
- [ ] N-1..N-6 NFRs per Section 10.4

**Data & operations**
- [ ] D-1 Pinecone + voyage-law-2 + per-agent namespaces + metadata schema
- [ ] D-2 Postgres property schema + supporting tables
- [ ] D-3 Ingestion pipeline with audit logging
- [ ] D-4 Live APIs: FEMA NFHL, FRED, HUD, FHFA, FDIC, Census
- [ ] D-5 (P2) Law update monitor (hash + RSS + OpenStates + Federal Register)
- [ ] D-6 (P2) MLS/IDX, PropStream/ATTOM/Regrid/AirDNA, HMDA
- [ ] G-1..G-12 Guardrails per Section 13 (each an implementable control, not a doc statement)

**Phase 2+ product features**
- [ ] PDF packet · user accounts/session history · document upload & analysis · email/notifications · 67-county coverage · credit education · statute-change alerts · drafting assist (attorney-supervised) · Stripe Identity
- [ ] Phase 3+: multi-state agents, professional portal, doc generation, investor mode, negotiation guidance, STR module, NL search, lender/title/e-sign integrations, education platform, portfolio + HOA modules, white-label

---

*Prepared by EVOLVV AI. Confidential. This scope consolidates all project documents into the final-state definition of the platform; Section 15 items require founder confirmation before they bind.*
