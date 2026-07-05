"""Starter legal corpus for the Legal & Regulation Agent (retrieval source).

IMPORTANT — read before using:
    Every ``text`` field below is a FAITHFUL PLAIN-LANGUAGE SUMMARY authored for
    semantic retrieval. It is NOT verbatim statutory or regulatory text and it is
    NOT legal advice. The summaries are intentionally conservative and educational;
    they surface + cite the law so the agent can route a user to the correct
    professional. All entries are pending review by licensed counsel before any
    production use. Citations and source URLs are real; the prose is a summary.

Each entry is a dict with these keys:
    id             stable slug used as the Pinecone vector id
    title          short human title
    citation       real legal citation (e.g. "Fla. Stat. §692.202")
    source_url     authoritative public URL (leg.state.fl.us / cornell / fincen)
    law_type       coarse domain tag used by the rule engine
    effective_date ISO date the provision took / takes effect
    text           conservative plain-language summary (clearly a summary)

Priority domains (project scope §6): SB 264 foreign ownership, Condominiums
Ch. 718 (SIRS / milestone inspections under SB 4-D / HB 913), FIRPTA, the FinCEN
Residential Real Estate rule, and HOAs (Ch. 720).
"""
from __future__ import annotations

STARTER_CORPUS: list[dict] = [
    {
        "id": "sb264-692201-definitions",
        "title": "SB 264 — Definitions (foreign principals & countries of concern)",
        "citation": "Fla. Stat. §692.201",
        "source_url": "https://www.flsenate.gov/Laws/Statutes/2023/692.201",
        "law_type": "sb264",
        "effective_date": "2023-07-01",
        "text": (
            "Summary: Section 692.201 defines the terms used in Florida's 2023 "
            "foreign real-property restrictions (SB 264). A 'foreign principal' "
            "includes governments, officials, political parties, and certain "
            "business entities of a designated 'foreign country of concern' — "
            "listed as China, Russia, Iran, North Korea, Cuba, Venezuela's "
            "Maduro regime, and Syria — as well as individuals who are domiciled "
            "in a country of concern and are not U.S. citizens or lawful "
            "permanent residents. Entities are covered when a foreign principal "
            "holds a controlling or specified ownership interest. These "
            "definitions drive who is restricted under §§692.202–.204."
        ),
    },
    {
        "id": "sb264-692202-agricultural-land",
        "title": "SB 264 — Restrictions on agricultural land",
        "citation": "Fla. Stat. §692.202",
        "source_url": "https://www.flsenate.gov/Laws/Statutes/2023/692.202",
        "law_type": "sb264",
        "effective_date": "2023-07-01",
        "text": (
            "Summary: Section 692.202 generally bars a foreign principal from a "
            "foreign country of concern from directly or indirectly owning, "
            "having a controlling interest in, or acquiring agricultural land in "
            "Florida, subject to narrow exceptions and a de minimis / registration "
            "path for interests acquired before the effective date. Existing "
            "owners may be required to register with the state. Whether specific "
            "land is 'agricultural' and whether a buyer is a 'foreign principal' "
            "are fact-specific legal determinations for counsel, not the agent."
        ),
    },
    {
        "id": "sb264-692203-near-military",
        "title": "SB 264 — Restrictions near military installations & critical infrastructure",
        "citation": "Fla. Stat. §692.203",
        "source_url": "https://www.flsenate.gov/Laws/Statutes/2023/692.203",
        "law_type": "sb264",
        "effective_date": "2023-07-01",
        "text": (
            "Summary: Section 692.203 restricts foreign principals from a country "
            "of concern from owning or acquiring real property within ten miles "
            "of a military installation or critical infrastructure facility in "
            "Florida. A narrow exception exists for one residential parcel up to "
            "two acres, not on or within five miles of a military installation, "
            "for a natural person with a current U.S. visa or asylum/parole "
            "status who purchases in their own name. Buyers must file a "
            "registration/affidavit at closing. Distance and facility questions "
            "are fact-specific and require professional verification."
        ),
    },
    {
        "id": "sb264-692204-china",
        "title": "SB 264 — Additional restrictions on parties tied to China (PRC)",
        "citation": "Fla. Stat. §692.204",
        "source_url": "https://www.flsenate.gov/Laws/Statutes/2023/692.204",
        "law_type": "sb264",
        "effective_date": "2023-07-01",
        "text": (
            "Summary: Section 692.204 imposes broader restrictions specific to the "
            "People's Republic of China. It generally prohibits the PRC "
            "government, PRC-based entities, and non-citizen/non-LPR individuals "
            "domiciled in the PRC from purchasing or acquiring any interest in "
            "real property anywhere in Florida, subject to the same narrow "
            "one-residential-parcel visa exception. Litigation has challenged "
            "aspects of these provisions, so applicability may turn on evolving "
            "court guidance — an attorney should confirm current enforceability."
        ),
    },
    {
        "id": "sb264-692205-affidavit-penalty",
        "title": "SB 264 — Buyer affidavit requirement & penalties",
        "citation": "Fla. Stat. §692.205",
        "source_url": "https://www.flsenate.gov/Laws/Statutes/2023/692.205",
        "law_type": "sb264",
        "effective_date": "2023-07-01",
        "text": (
            "Summary: Section 692.205 requires a buyer of Florida real property to "
            "provide, at or before closing, an affidavit attesting that the buyer "
            "is not a foreign principal barred by §§692.202–.204, or that an "
            "exception applies. Violations can carry civil penalties and, in some "
            "cases, forfeiture, and knowing violations may be criminal. The "
            "affidavit is a mandatory closing document for affected transactions; "
            "a real-estate attorney or title agent typically prepares it."
        ),
    },
    {
        "id": "firpta-1445-withholding",
        "title": "FIRPTA — Withholding on dispositions by foreign persons",
        "citation": "26 U.S.C. §1445",
        "source_url": "https://www.law.cornell.edu/uscode/text/26/1445",
        "law_type": "firpta",
        "effective_date": "1980-12-05",
        "text": (
            "Summary: Under the Foreign Investment in Real Property Tax Act "
            "(FIRPTA), 26 U.S.C. §1445 requires the buyer (transferee) to withhold "
            "tax when a foreign person sells a U.S. real property interest. The "
            "standard withholding rate is 15% of the amount realized (generally "
            "the gross sales price), with a reduced 10% rate for certain "
            "residences between $300,000 and $1,000,000 and a possible exemption "
            "below $300,000 when the buyer will use it as a residence. Sellers may "
            "apply for a reduced-withholding certificate. Whether a seller is a "
            "'foreign person' and how much to withhold are tax questions for a "
            "CPA or tax attorney; the buyer bears liability if withholding is "
            "missed."
        ),
    },
    {
        "id": "fincen-rre-reporting",
        "title": "FinCEN Residential Real Estate Rule — reporting of non-financed transfers to entities/trusts",
        "citation": "31 C.F.R. §1031.320",
        "source_url": "https://www.fincen.gov/residential-real-estate",
        "law_type": "fincen",
        "effective_date": "2025-12-01",
        "text": (
            "Summary: FinCEN's Residential Real Estate Rule (31 C.F.R. §1031.320) "
            "requires reporting of certain non-financed ('all-cash') transfers of "
            "U.S. residential real property to a legal entity or trust. A "
            "'reporting person' (typically a settlement/title professional under a "
            "cascade) files a Real Estate Report capturing the transferee entity/"
            "trust, its beneficial owners, the property, and payment details. "
            "Transfers to individuals, and most transfers involving a "
            "loan/financing from a regulated lender, are generally excluded. The "
            "rule targets money-laundering risk in entity and trust purchases. "
            "Whether a given transfer is reportable and who files is a "
            "professional determination."
        ),
    },
    {
        "id": "fincen-boi-cta",
        "title": "Corporate Transparency Act — beneficial ownership context for entity buyers",
        "citation": "31 U.S.C. §5336",
        "source_url": "https://www.law.cornell.edu/uscode/text/31/5336",
        "law_type": "fincen",
        "effective_date": "2024-01-01",
        "text": (
            "Summary: The Corporate Transparency Act (31 U.S.C. §5336) directs "
            "certain companies to report beneficial ownership information (BOI) to "
            "FinCEN. When real estate is purchased through an LLC or corporation, "
            "the buying entity may separately have BOI reporting obligations, and "
            "its beneficial owners may surface in the FinCEN Residential Real "
            "Estate reporting cascade. Scope and current applicability (including "
            "to domestic vs. foreign-formed entities) have shifted through "
            "rulemaking and litigation; confirm current requirements with counsel "
            "before relying on any exemption."
        ),
    },
    {
        "id": "ch718-condominium-act",
        "title": "Florida Condominium Act — governance and buyer disclosures",
        "citation": "Fla. Stat. §718.503",
        "source_url": "https://www.flsenate.gov/Laws/Statutes/2023/718.503",
        "law_type": "ch718",
        "effective_date": "1976-01-01",
        "text": (
            "Summary: Chapter 718 (the Condominium Act) governs Florida "
            "condominiums, including a buyer's right to disclosure documents. "
            "Section 718.503 requires developers and, for resales, sellers to "
            "furnish prescribed documents — the declaration, bylaws, articles, "
            "governance form, financial information, and (for resales) a "
            "frequently-asked-questions and estoppel/financial disclosure — and "
            "provides a statutory cancellation (rescission) window (commonly three "
            "days for resales) after receipt. Missing or late disclosures can "
            "affect the buyer's cancellation rights. A closing attorney should "
            "confirm the applicable documents and deadlines."
        ),
    },
    {
        "id": "ch718-sirs-milestone-553899",
        "title": "Condo structural safety — milestone inspections & SIRS (SB 4-D / HB 913)",
        "citation": "Fla. Stat. §718.112(2)(g) & §553.899",
        "source_url": "https://www.flsenate.gov/Laws/Statutes/2024/718.112",
        "law_type": "ch718",
        "effective_date": "2022-05-26",
        "text": (
            "Summary: Following the 2021 Surfside collapse, Florida enacted "
            "structural-safety requirements for condominium and cooperative "
            "buildings three stories or higher. Section 553.899 establishes "
            "'milestone inspections' (generally by 30 years of age, or 25 years "
            "near the coast, then every 10 years). Section 718.112(2)(g) requires "
            "a Structural Integrity Reserve Study (SIRS) and restricts the "
            "association's ability to waive or underfund reserves for the "
            "structural components it covers. Later amendments (2024 SB 154 / "
            "HB 913-era changes) adjusted timing, phased funding, and reporting. "
            "For buyers this can mean significant reserve funding or special "
            "assessments; the association's inspection and SIRS reports should be "
            "reviewed by a professional before closing."
        ),
    },
    {
        "id": "ch718-estoppel-718116",
        "title": "Condo assessments & estoppel certificate",
        "citation": "Fla. Stat. §718.116",
        "source_url": "https://www.flsenate.gov/Laws/Statutes/2023/718.116",
        "law_type": "ch718",
        "effective_date": "1992-01-01",
        "text": (
            "Summary: Section 718.116 addresses liability for condominium "
            "assessments, including a buyer's potential joint-and-several "
            "liability with the prior owner for unpaid assessments, and provides "
            "for an estoppel certificate stating amounts owed. Ordering and "
            "reviewing the estoppel certificate before closing is standard to "
            "avoid inheriting unpaid dues or special assessments. Exact amounts "
            "and liability are transaction-specific and confirmed by the closing "
            "agent or attorney."
        ),
    },
    {
        "id": "ch720-hoa-disclosure",
        "title": "Homeowners' Association Act — buyer disclosure summary",
        "citation": "Fla. Stat. §720.401",
        "source_url": "https://www.flsenate.gov/Laws/Statutes/2023/720.401",
        "law_type": "ch720",
        "effective_date": "1995-10-01",
        "text": (
            "Summary: Chapter 720 governs mandatory homeowners' associations. "
            "Section 720.401 requires that a prospective parcel buyer be given a "
            "disclosure summary stating that membership is mandatory, that "
            "assessments and governing documents apply, and that the buyer may be "
            "obligated to pay recorded assessments. The contract is generally "
            "voidable by the buyer within a statutory period (commonly three days) "
            "if the disclosure summary is not provided before execution. Buyers "
            "should review the association's governing documents, budget, and any "
            "special assessments; a real-estate attorney can confirm rescission "
            "rights and obligations."
        ),
    },
]
