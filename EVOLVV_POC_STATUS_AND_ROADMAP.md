# EVOLVV AI — Proof of Concept: Status, Architecture & Roadmap

| Field | Detail |
| --- | --- |
| Prepared by | EVOLVV AI |
| Prepared for | Mazen Hasan Al Fardan |
| Purpose | What the current proof of concept is, how it is built and wired, what it proves, and everything that remains to reach the full-scope platform |
| Companion document | `EVOLVV_AI_FULL_PROJECT_SCOPE.md` (the final-state target this POC is measured against) |
| Codebase state | Mobile app (Expo / React Native + Supabase), branch `mobile-app` |
| Date | July 2026 |

---

## 1. Executive Summary

The proof of concept is a **working mobile application** that walks a buyer through an entire Florida residential real-estate transaction — from browsing a property, through getting "transaction-ready," to making an offer, going under contract, closing, and recording the deed. It runs on real infrastructure (Supabase auth, database, storage, and one live government-data lookup), has real per-user data persistence, and a genuine state machine that gates each step of the journey on real conditions.

**What it is:** a high-fidelity, end-to-end demonstration of the *user experience, the transaction journey, and the data model* of the platform.

**What it is not (yet):** the AI system. The scope document describes a four-agent, Claude-powered intelligence layer (Persona, Inventory, Finance, Legal) orchestrated by LangGraph over a Pinecone legal corpus. **None of that AI layer exists in the POC** — and this is by deliberate design. Every "analysis," "score," and "flag" in the POC is produced by hand-written deterministic rules, not by a model. The header of the analysis engine says so explicitly: *"the 'AI' moment is a complete stub, per the approved plan (NO Claude call)."*

This was the correct scoping decision for a POC: it proves the shell, the flow, and the plumbing are sound and demoable, while deferring the expensive, licensing-gated, counsel-gated intelligence layer until the foundation is validated.

---

## 2. What We Have Built — Feature by Feature

For each area: **what the user sees**, **how it works**, and **how it is wired**.

### 2.1 Authentication & Onboarding
- **Looks like:** a sign-in screen; on first sign-up the account is auto-provisioned.
- **Works:** real email/password auth via Supabase Auth, with session persistence (AsyncStorage) and auto-refresh.
- **Wired:** `src/auth/AuthProvider.tsx` wraps `getSession()` + `onAuthStateChange`. A Postgres trigger `handle_new_user()` bootstraps a new user's `profile`, `journey`, and six locked milestone stages the moment they sign up. Every table is protected by row-level security scoped to `auth.uid()`.

### 2.2 Persona / Profile Intake
- **Looks like:** a six-section profile form (Identity, Residency, Income, Family, Goals, Timeline) plus a **"Use demo persona"** button (fills a sample H-1B buyer). A live **"Persona read"** card shows a complexity score out of 100 and a band.
- **Works:** saving writes to the `profiles` table and recomputes complexity. The score is `computeComplexity()` — a deterministic rule (visa +30, ITIN/foreign +40, thin credit +20, etc.).
- **Wired:** `src/app/(app)/(tabs)/profile.tsx` → `profiles` table → `src/lib/analysis.ts`.
- **Gap vs scope:** it's a **form, not a conversational intake**; there is no NL extraction, no 10-segment classification, and the profile currently gates nothing (it only switches on Fit scores).

### 2.3 Property Browse, Search & Detail
- **Looks like:** a home screen with a hero, price/beds pickers, filter chips, and a grid of property cards with "Best fit / Best value" tags; a dedicated Search tab; and a full property detail screen with facts, a flood badge, a Fit badge, and "Why this fits you" reasons.
- **Works:** browse/search/sort/filter are **in-memory over a hardcoded array of ~11 Miami-Dade listings** (real addresses and coordinates; price/beds/HOA are realistic seeded values). Sorting by Fit activates once a profile with income exists.
- **Wired:** `src/lib/listings.ts` (the array) → `src/lib/fit.ts` (`computeFit`) → the home/search/detail screens.

### 2.4 Live Property Lookup (the one real external integration)
- **Looks like:** pressing **"Select this property"** enriches the property and starts the journey.
- **Works:** a Supabase Edge Function chains three **live** calls — US Census geocoder → FEMA flood hazard (zone / SFHA / base-flood elevation) → Miami-Dade Property Appraiser (folio, beds/baths, sqft, year built). HOA is estimated (~$0.90/sqft/mo). Each result is stamped `source: live | seed | partial`, with a hardcoded fallback for two Brickell addresses if the county service is down.
- **Wired:** `supabase/functions/property-lookup/index.ts`, invoked via `src/lib/api.ts` → inserts a `properties` row → resets the journey.
- **This is the single genuinely "live data" piece of the platform today**, and it proves the county/FEMA integration pattern works.

### 2.5 The Transaction Journey (the strongest asset)
- **Looks like:** a step-by-step roadmap. Two synchronized views: six high-level **milestones** (selected → get ready → offer → contract → close → deed) and a nine-step **tracker** that expands "get ready" into readiness / gaps / financing / report. One step is active at a time, with auto-advance where appropriate and manual "Continue" elsewhere.
- **Works:** this is a **real state machine with real gating.** A step completes only when its actual data conditions are met — e.g. the gaps step clears only when no blocking gaps remain; the report step requires blocking gaps cleared **and** a financing pathway chosen. Completed steps are reviewable; deep-links (`?focus=`) jump to a step.
- **Wired:** `src/journey/steps.ts`, `milestones.ts`, `requirements.ts`, and `useJourney.tsx` (`reconcile()` persists state to `journeys` / `journey_stages`).

### 2.6 Readiness Analysis & Gaps
- **Looks like:** the readiness step surfaces a set of "gaps" (missing documents / attention items) that the user resolves.
- **Works:** `runAnalysis` inserts rule-generated `gaps` rows and **auto-resolves** a gap if a matching reusable document already exists from a prior property (e.g. proof of status, pre-approval, proof of funds carry over). "Generate report" flips `report_generated = true`.
- **Wired:** `src/lib/analysis.ts` (`generateAnalysis`) → `gaps` table → `src/lib/documents.ts` (reusable-doc templates).
- **Gap vs scope:** the flags/factors are **static English strings** triggered by simple conditions (`if type includes 'condo'`, regex on status) — condo SB 4-D, FIRPTA, SB 264. There are no citations, no legal corpus, no severity typing.

### 2.7 Financing Step
- **Looks like:** four pathway cards (Conventional, FHA, Foreign national, ITIN) with static requirement bullets; selecting one records the choice; a lender handoff card appears.
- **Works:** selecting a pathway writes `financing_pathway` to the journey row. **No eligibility computation, no cost model, no rates.**
- **Wired:** `src/components/StepPanels.tsx` (FinancingPanel) → `journeys`.

### 2.8 Offer / Contract / Close / Deed
- **Looks like:** each is a checklist of tappable items; completing all unlocks the next milestone. The deed screen ends in a celebration screen with confetti.
- **Works:** self-attested checkboxes write booleans into `journeys.stage_data`. `recordDeed()` marks the property `deed_recorded` / `closed_at` and archives it as a closed property in the Vault.
- **Wired:** `src/app/(app)/{offer,contract,close}.tsx` → `ChecklistStage` → `requirements.ts` (the `CHECKLISTS`); `deed.tsx` → `Confetti`.
- **Gap vs scope:** there is **no real offer submission, contract, escrow, or title recording** — these are self-attested checklists that drive the roadmap forward.

### 2.9 Professionals Directory & Handoff
- **Looks like:** a searchable directory of experts (lenders, attorneys, title, inspector, agent, etc.) with role filters; "Set as primary" per role; "Use for this step" when arriving from a journey step; and an "engage" action that opens a thread.
- **Works:** experts are **seeded database rows.** Engaging inserts/updates a real `handoffs` row (status "engaged"); a scheduling modal stores a call/meeting time on the row. "Recommended" is a **deterministic hash of the role name** — a placeholder, not real matching.
- **Wired:** `experts` / `services` tables (seeded) → `src/lib/professionals.ts` → `professionals.tsx`, `HandoffCard`, `ScheduleModal`.

### 2.10 Document Vault
- **Looks like:** closed deeds, a documents list, a cost-transparency breakdown, and the readiness report artifact.
- **Works:** reads real `documents` and `services` rows for the journey. Documents are created during gap-resolution and stored in a **private Supabase Storage bucket** (RLS-scoped per user). The readiness report is assembled live from journey/profile/property/handoff data. Cost transparency sums seeded `services` prices (labeled illustrative).
- **Wired:** `documents` table + storage bucket (`0002_storage.sql`) → `vault.tsx`.
- **Gap vs scope:** the report is a rendered on-screen summary, **not a generated PDF**, and documents are metadata + files — **nothing is analyzed** against law.

### 2.11 Messages
- **Looks like:** one thread per engaged professional.
- **Works:** **static stub** — every thread shows the same canned message; no input box, no real messaging.
- **Wired:** derived from `handoffs` rows.

---

## 3. Architecture — How It Is Wired

### 3.1 Stack
| Layer | Technology |
| --- | --- |
| Client | Expo / React Native (expo-router), TypeScript, React 19 |
| Auth | Supabase Auth (AsyncStorage session persistence) |
| Database | Supabase Postgres, row-level security on every user table |
| Storage | Supabase private `documents` bucket, RLS by `auth.uid()` prefix |
| Serverless | One Supabase Edge Function (Deno): `property-lookup` |
| Live data | US Census geocoder, FEMA flood hazard, Miami-Dade Property Appraiser |
| "Intelligence" | Deterministic TypeScript rule functions (no AI) |

> **Note on stack divergence:** the scope document (SOW) specifies a Python / FastAPI / LangGraph backend with Pinecone. The POC intentionally runs entirely on Supabase + TypeScript with no LangGraph or Pinecone. This is **open decision #4** and must be resolved before the agent layer is built (see Section 6).

### 3.2 Data Model (Supabase)
- **Per-user tables (RLS-scoped):** `profiles`, `properties`, `journeys`, `journey_stages`, `gaps`, `documents`, `handoffs`.
- **Reference tables (read-only, seeded):** `experts`, `services`.
- **Signup trigger:** `handle_new_user()` creates a profile, a journey, and six locked milestone stages.
- **Migrations 0003 / 0004** added: `properties.deed_recorded` / `closed_at`, `handoffs.scheduled_type` / `scheduled_at`, `journeys.primary_experts` (jsonb), `documents.template_key`.

### 3.3 The Deterministic Engines (what stands in for the AI today)
| Function | File | What it computes |
| --- | --- | --- |
| `computeComplexity` | `lib/analysis.ts` | Persona complexity /100 via regex/keyword rules on status/credit/use-type |
| `generateAnalysis` | `lib/analysis.ts` | Factors + document-gap seeds as static strings, branching on profile/property |
| `computeFit` | `lib/fit.ts` | Property-fit score (base 62 ± affordability / flood / HOA), clamped 41–98, with templated reasons |
| `pickRecommended` | `lib/professionals.ts` | Placeholder "recommended expert" via a name hash |

All of these are honest rule engines — deterministic and auditable, which matches the scope's "deterministic engines only" invariant — but they are **not** the documented weighted scoring models, and they do not consult any external knowledge, law, or live financial data beyond the property lookup.

---

## 4. What the Proof of Concept Proves

**It proves:**
1. **The end-to-end journey is coherent and demoable.** A user can go from browsing to a recorded deed in one continuous, gated flow.
2. **The data model holds.** A per-user, RLS-secured schema with a journey state machine, gaps, documents, handoffs, and reference data works and persists correctly.
3. **Live government data integration is feasible.** The Census → FEMA → county-appraiser chain returns real parcel and flood data with graceful fallback and provenance stamping.
4. **The UX and product narrative land on mobile.** A native app already exceeds the scope's "PWA at demo stage" bar.
5. **Deterministic scoring is a viable, defensible approach.** Fit and complexity scores compute instantly, transparently, and without ML — consistent with the platform's legal posture.
6. **The handoff-to-professional model is structurally sound.** Engage → record → schedule against real rows.

**It deliberately does not prove (and was not meant to):**
- That the AI agents work — there are none.
- That legal answers are accurate/cited — there is no legal corpus.
- That financial estimates are correct — there is no cost model.
- That property intelligence is complete — only ~3 of 10 layers, one county.
- That the platform scales beyond Miami-Dade or beyond the buy flow.

**In one sentence:** the POC proves the *skeleton, skin, and plumbing* of the platform are real and work; it does not yet contain the *brain* the scope describes.

---

## 5. What Is Left — Gap Register & What Each Requires

Grouped from lowest to highest build effort. IDs reference `EVOLVV_AI_FULL_PROJECT_SCOPE.md` Section 16.

### 5.1 Quick wins — deterministic, no new infrastructure (weeks, not months)
These extend the existing rule-function pattern and stay on the current stack. **Highest ROI to make the POC feel "intelligent."**

| Feature | Scope ID | What's required |
| --- | --- | --- |
| **Florida finance cost model** — doc-stamps, intangible tax, title, PITI range, cash-to-close | F-2, F-3 | Add `lib/finance.ts` with the fixed formulas already specified in the scope ($0.35/$100 mortgage stamp, 0.2% intangible, $0.70/$100 deed stamp as seller context). Pure math over existing profile + property fields. Wire into the Financing step. |
| **Best / expected / worst scenarios** | F-4 | Run the cost model 3× with varied rate/down-payment. Trivial once the model exists. |
| **Property Intelligence Score /100** | I-3 | A weighted-sum function like `computeFit` over flood / HOA / age / tax fields already fetched. Render with the existing badge UI. |
| **Ten persona segments** | P-2 | Deterministic mapping from profile fields → segment label. ~30 lines. |
| **Typed risk flags (severity + routing)** | P-4, I-5 | Refactor `generateAnalysis` strings into typed `{severity, routing}` objects; render as flag alert cards (UI-05). |
| **Recommendation Engine (score fusion)** | E-1 | Deterministic weighted combine of the component scores + gating rules (per the invariant, not ML). |
| **Finance pathway eligibility + reasons** | F-1 | Turn the 4 static cards into eligible / ineligible-with-reason via rules on the profile. |
| **Persistent disclaimer banner** | U-10 | One component in the app shell. |
| **Lender handoff packet content** | F-9 | Assemble existing profile + property + score data into a structured packet view. |

### 5.2 Medium effort — new integrations on the current stack (1–3 months)
| Feature | Scope ID | What's required |
| --- | --- | --- |
| Runtime mortgage rates (FRED/Freddie) + loan limits (HUD/FHFA) | F-10 | One more public-API call in the existing edge-function pattern; loan limits are near-static JSON tables. |
| Real property database (vs hardcoded array) + structured search | I-7, D-2 | A `florida_properties` table + supporting tables; migrate browse/search to query Postgres. |
| Expanded property intelligence layers (ownership, permits, HOA/SIRS, environmental) | I-2, I-6 | Additional county/clerk/FDEP integrations per county; provenance + freshness stamping; confidence scoring. |
| Sell flow end-to-end | U-12, F-11 | Seller intake, net-proceeds estimate, disclosure obligations — mostly deterministic + UI. |
| Real professional matching | E-2 | Replace the name-hash with weighted matching on role / budget / fit. |
| PDF Transaction Readiness packet | R-1 | Render the existing readiness data to a branded PDF. |

### 5.3 Major projects — the AI layer & compliance infrastructure (the real build)
These require an **architecture decision first** (Section 6) and are multi-month efforts.

| Feature | Scope ID | What's required |
| --- | --- | --- |
| **Conversational chat interface** | UI-03 | The scope's central interaction paradigm — the POC has none. |
| **Four Claude agents (Persona, Inventory, Finance, Legal)** | P/I/F/L series | Claude integration, system prompts, per-agent knowledge, NL extraction. |
| **LangGraph orchestration + shared AgentState + human gates + memory** | O-1..O-4 | The orchestration layer; likely a Python backend. |
| **Legal corpus: Pinecone + voyage-law-2 + cited retrieval** | L-1..L-8, D-1 | Statute ingestion pipeline, embeddings, retrieval, zero-hallucination citation enforcement, counsel review. |
| **Compliance & Finance scoring per spec** | L-3, F-5 | The full weighted models (not the current rules). |
| **Ingestion pipeline + audit + law-update monitor** | D-3, D-5 | Fetch → chunk → embed → store → immutable audit. |

### 5.4 Later phases (per scope roadmap)
KYC / identity verification (Stripe/Persona/Trulioo), MLS/IDX + paid data (ATTOM/PropStream), 67-county coverage, user accounts & session history, document upload analysis, notifications/law-change alerts, multi-state expansion, licensed professional portal, investor analytics, e-signature, white-label.

---

## 6. Decisions Required Before the Big Build (from Scope Section 15)

Two conflicts block the intelligence layer and are founder decisions, not engineering ones:

1. **Backend stack (#4).** The POC is Supabase + TypeScript; the scope specifies Python / LangGraph / Pinecone (which are load-bearing across all four agent plans). Decide: **migrate the backend to Python/LangGraph, or re-spec the agent layer on the Supabase + Edge Functions + Claude stack.** Almost all Section 5.3 work depends on this. *(The Section 5.1 deterministic quick wins do **not** — they can proceed now regardless.)*

2. **Profile-first vs property-first (#13).** The documents mandate profile-first (Persona intake before any property query). The POC has drifted to **property-first browsing** (home is a listings grid; the profile gates nothing). This is a genuine architectural contradiction to resolve deliberately.

Also outstanding from Section 15 and relevant here: platform naming (EVOLVV vs PropClose), whether the sell flow stays in scope, and county rollout ordering.

---

## 7. Recommended Near-Term Path

1. **Lock the two decisions in Section 6** (backend stack; profile-first vs property-first).
2. **Ship the Section 5.1 quick wins now** — they're cheap, demoable, on the current stack, and make the POC feel like a scored/flagged decision-support tool. Start with the **Finance cost model (F-2/F-3)** — highest ROI, fully specified, no blockers.
3. **Prototype one real agent end-to-end** (Persona or Legal) on the chosen stack to de-risk the AI layer before committing to all four.
4. **Stand up the legal corpus pipeline** in parallel — it's the longest-lead, counsel-gated item and the platform's core differentiator.

---

*Prepared by EVOLVV AI. This document reflects the codebase on branch `mobile-app` as of July 2026 and is intended to be read alongside `EVOLVV_AI_FULL_PROJECT_SCOPE.md`.*
