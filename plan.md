# PLAN.md — EVOLVV / PropClose Buyer-Side POC

> Build spec for a full-stack **buyer-only** proof of concept. Web app (desktop-first, responsive), React + Supabase, live Miami-Dade / FEMA / Census data where clean public APIs exist, seeded data everywhere else. Profile-first flow. Journey runs from first app open to **title deed recorded**.
>
> This is a **demo artifact**, not the production platform. Optimize for a client watching a screen-share or opening a shared URL. Do not build the production RAG/legal stack.

---

## 0. Scope, locked

**In scope**
- Buyer side only. No seller flow. No agent/broker portal.
- One primary happy path, start to finish, that reads as complete.
- Working Supabase Auth + persistent per-user profiles (survives logout/login).
- A **journey state machine** that gates progress: a stage unlocks when the prior stage's requirement is met. Status-tracker feel (dashboard + rail), not game mechanics (no XP, badges, confetti).
- Live government data for **Miami-Dade County only**, limited to sources with clean public APIs (below). Everything else is seeded.

**Out of scope for the POC**
- FastAPI, LangGraph, Pinecone, voyage-law-2. Not needed for a buyer CRUD + state-machine demo. Supabase (Postgres + Auth + REST + Edge Functions + RLS) covers the backend.
- Statewide / 67-county coverage. One county, one deep path.
- Real payment processing, real document generation, real e-signature.
- Compliance/legal content. **But** keep the *architecture* honest: every regulated step ends in a handoff node (see §7). This costs nothing and demos the product thesis.

**Locked decisions**
- Flow order: **profile-first, then property.** (Reference HTML is property-first; we invert it.)
- County: **Miami-Dade, FL.**
- Layout: **web, desktop-first, responsive down to tablet.** Not the phone frame in the reference.
- Backend host: existing **Supabase cloud project.**

**Open decisions (defaults chosen so the build is not blocked)**
1. Frontend host for the demo. Default: **Netlify** static deploy of the Vite build; produces a shareable URL. (Alternative: localhost screen-share. Vercel also fine.) Decide before the deploy step; does not block earlier phases.
2. Include the AI assistant chat panel? Default: **stub it** (canned Q&A from seed data) in Phase 1; wire one real Claude call in Phase 4 only if time allows. Not on the critical path.
3. Real Supabase Storage document uploads vs faked "uploaded" chips? Default: **real Storage**, it is cheap in Supabase and demos well.

---

## 1. What we take from the reference HTML (`Mazen_AI_-_MVP_v2`)

The reference is a mobile mock, property-first, nationwide demo data (buyer "Daniel Reyes," H-1B). Treat it as **visual + IA reference only**.

**Keep (adapt to web):**
- Screen set: Dashboard, Build Profile, Choose Property, AI Analysis, Gaps, Expert Marketplace, Readiness Report.
- The **journey rail** as a persistent element (move it to a left sidebar on desktop).
- The readiness **Ring score** + banded status ("Nearly ready" etc.).
- The **profile-vs-property analysis** framed as three buckets (Possible / Attention / Missing).
- The **gap list** with a concrete next step per gap.
- The **expert marketplace** cards (this is the handoff surface, keep it central).
- Cost-transparency breakdown (data / professional / platform) as a static illustrative element.
- Palette: navy `#0b2a4a`, teal `#34c2b6` / `--teal-500/600`, warm off-white `#faf9f5`, layered card surfaces, pill + ring components.

**Change:**
- **Invert order:** Profile → Property → Analysis. The complexity/persona read is what personalizes everything downstream, so it comes first.
- **Reframe AI Analysis output** from verdicts to factors + handoff. Replace "Credit qualifies," "Yes you can afford this," "pick the lowest-cost financing path" with "Factors a lender will confirm," "What to review," etc. (see §7).
- **Rebuild for desktop:** sidebar journey rail + multi-column dashboard, not stacked phone cards + bottom sticky carts.
- Demo persona stays a foreign-national/visa buyer (it exercises the complexity dimension the platform is about) but data is **Miami-Dade-specific**.

**Add (missing from the reference):**
- **First-run / empty states** for every screen (empty profile, no property chosen, score = 0). Required to show "the journey from opening the app."
- **Journey extended past "Transaction Ready" to title deed** (see §2). The reference ends at a readiness score; we continue through offer, contract, closing, deed.
- Real auth + persistence.
- The journey **state machine** as an actual gating engine, not a decorative rail.

**Drop:** entire seller flow, `sellerJourney`, `seller` data, mode toggle.

---

## 2. The journey model (the spine of the app)

The state machine **is** most of the app. Model it as an ordered list of stages; each stage has a `requirement` predicate over the user's data. A stage is `locked` / `active` / `complete`. The next stage unlocks only when the active stage's requirement is satisfied. Persist current stage + per-stage status in Postgres.

**Stages (buyer, first open → title deed):**

| # | key | label | Unlock requirement (predicate) | Ends in handoff? |
|---|-----|-------|-------------------------------|------------------|
| 1 | `account` | Account created | Auth session exists | no |
| 2 | `profile` | Build profile | All required profile sections complete | no |
| 3 | `property` | Choose property | A property is attached to the journey | no |
| 4 | `analysis` | AI analysis | Analysis has been generated for profile+property | no |
| 5 | `gaps` | Close gaps | All `blocking` gaps resolved (docs uploaded / items checked) | no |
| 6 | `financing` | Financing pathway | Financing pathway selected | **yes — lender** |
| 7 | `experts` | Expert review | ≥1 required expert engaged (mock booking) | **yes — attorney/insurance** |
| 8 | `report` | Readiness report | Report generated | no |
| 9 | `offer` | Offer prepared | Offer packet marked ready | **yes — licensed agent** |
| 10 | `contract` | Under contract | Contract stage confirmed | **yes — title company** |
| 11 | `closing` | Closing prep | Closing checklist complete | **yes — closing attorney** |
| 12 | `deed` | Title deed recorded | Final stage; journey complete | no |

Stages 1–8 map to the reference's flow (reframed + reordered). Stages 9–12 are the extension to title deed the demo needs.

**Behavior:**
- Dashboard always shows: current stage, readiness ring, next action, full rail with locked/active/complete states.
- Rail items past the current stage are visibly locked (dimmed + lock icon), not clickable to "complete," but tappable to preview.
- Completing a stage animates the rail forward and advances the ring. Keep it calm: a smooth advance, not a game reward.

---

## 3. Data strategy

**Live (Miami-Dade only, public, keyless or instant-key):**

> Verify every endpoint at build time. Do not hardcode dataset IDs from memory. Confirm current dataset names / layer numbers in the portal, then wire them.

- **Census Geocoder** — address → coordinates + census geography. Keyless.
  - Base: `https://geocoding.geo.census.gov/geocoder/` (confirm current path/params).
- **FEMA National Flood Hazard Layer (NFHL)** — flood zone (e.g. "Zone AE") by point. Keyless ArcGIS REST query.
  - Base: `https://hazards.fema.gov/gis/nfhl/rest/services/public/NFHL/MapServer` (confirm layer index for flood hazard zones, then query by geometry). This is the strongest "live data" moment for a FL buyer; make it visible in the property + analysis screens.
- **Miami-Dade property / parcel data** — parcel, use, year built, assessed value, folio.
  - Sources to check, in order: Miami-Dade **GIS Open Data / ArcGIS Hub**, and the **Property Appraiser** parcel layer. Confirm the live parcel feature service and its queryable fields at build time. If the county API proves flaky or gated, **fall back to seeding 15–20 real Brickell/Miami-Dade parcels** captured once by hand. The demo must not depend on a fragile county endpoint at showtime.

**Seeded (Supabase tables, hand-authored realistic data):**
- Expert marketplace (attorney, lender, insurance, title, inspector, broker) — names, ratings, availability, cost.
- Services + cost-transparency rows.
- Gap templates and analysis-factor templates.
- Financing pathways (conventional / FHA / foreign-national / ITIN) as descriptive options, not decisions.
- Any property field the live API doesn't return (HOA dues, listing price) — seed or mark "estimate."

**Data-layer rule:** the frontend never calls a gov API directly. Route all external calls through a **Supabase Edge Function** (`property-lookup`) that: takes an address, calls Census → FEMA → county, normalizes to one JSON shape, caches the result on the journey's property row. This hides API quirks, avoids CORS pain, and means a demo works even if an endpoint is briefly down (cache).

---

## 4. Architecture

```
React (Vite) + Tailwind      ── UI, journey rail, screens, empty + populated states
  │  supabase-js
  ▼
Supabase
  ├─ Auth                    ── email/password (magic link optional)
  ├─ Postgres + RLS          ── profiles, journeys, properties, gaps, documents, handoffs
  ├─ Storage                 ── document uploads (pre-approval, condo docs, flood quote)
  └─ Edge Functions
        ├─ property-lookup   ── Census + FEMA + county, normalized + cached
        └─ analysis (opt.)   ── generates factor buckets; optional single Claude call
```

- **No separate API server.** Supabase is the backend.
- **State machine lives in the frontend** (pure functions over the user's data) with stage status **persisted** to Postgres so it survives refresh/login. Requirement predicates are the single source of truth for unlock logic; keep them in one module (`journey/requirements.ts`).
- **One optional AI moment:** if you want a real Claude call, do it in the `analysis` Edge Function for a persona/complexity read or to phrase the factor buckets. Keep it server-side. It is not required for the demo to work.

**Suggested structure:**
```
/src
  /journey        requirements.ts, stages.ts, useJourney.ts
  /screens        Dashboard, Profile, ChooseProperty, Analysis, Gaps,
                  Financing, Experts, Report, Offer, Contract, Closing, Deed
  /components     JourneyRail, Ring, Pill, PropertyCard, GapRow, ExpertCard, HandoffCard, EmptyState
  /lib            supabaseClient.ts, api.ts (calls Edge Functions)
  /styles         tokens.css (palette above)
/supabase
  /functions/property-lookup
  /functions/analysis
  /migrations     schema + RLS
  seed.sql        experts, services, gap/analysis templates
```

---

## 5. Supabase schema (first cut)

RLS on every user-owned table: a user reads/writes only rows where `user_id = auth.uid()`. Reference/seed tables (experts, services) are read-only to all authenticated users.

```sql
-- profiles: one per auth user
profiles(
  user_id uuid pk references auth.users,
  full_name text, dob text,
  citizenship text, us_status text,        -- e.g. 'H-1B', 'ITIN', 'citizen'
  annual_income int, credit_band text,
  household text, co_buyer text,
  goal text, use_type text, move_timeline text,
  complexity_score int,                     -- derived; the persona read
  created_at timestamptz default now()
)

-- one active journey per user (POC: 1:1)
journeys(
  id uuid pk, user_id uuid references auth.users,
  current_stage text default 'account',
  readiness_score int default 0, readiness_band text,
  property_id uuid references properties,
  created_at timestamptz default now()
)

-- per-stage status, so gating survives refresh
journey_stages(
  id uuid pk, journey_id uuid references journeys,
  stage_key text, status text default 'locked', -- locked|active|complete
  completed_at timestamptz,
  unique(journey_id, stage_key)
)

-- the chosen property + cached external lookups
properties(
  id uuid pk, user_id uuid references auth.users,
  address text, folio text, area text,
  price int, beds int, baths int, sqft int, year_built int, type text,
  hoa int, flood_zone text,                 -- flood_zone from FEMA
  lookup_json jsonb,                         -- raw normalized Census+FEMA+county
  source text, created_at timestamptz default now()
)

-- gaps generated for this journey
gaps(
  id uuid pk, journey_id uuid references journeys,
  title text, detail text, severity text,   -- blocking|attention
  category text, resolved bool default false
)

-- uploaded documents (Supabase Storage keys)
documents(
  id uuid pk, user_id uuid references auth.users,
  journey_id uuid, kind text, storage_path text,
  status text default 'uploaded', created_at timestamptz default now()
)

-- handoff records: the compliance firewall, made concrete
handoffs(
  id uuid pk, journey_id uuid references journeys,
  stage_key text, professional_role text,   -- lender|attorney|insurance|title|agent
  expert_id uuid references experts,
  status text default 'suggested',           -- suggested|engaged|complete
  created_at timestamptz default now()
)

-- seed / reference (read-only to users)
experts(id uuid pk, role text, name text, rating numeric, reviews int,
        verified bool, avail text, cost text, response text, county text)
services(id uuid pk, key text, title text, detail text, price int, free bool)
```

---

## 6. Screen inventory (each needs empty + populated states)

1. **Auth** — sign up / log in. On first sign-in, create `journey` + `journey_stages` (all locked except `profile` active).
2. **Dashboard** — greeting, readiness ring, current-stage card, next-action CTA, full journey rail (sidebar on desktop), shortcuts. *Empty:* score 0, "Start with your profile."
3. **Build Profile** — progressive sections (Identity, Residency, Income, Family, Goals, Timeline). Writes to `profiles`; derives `complexity_score`. Completing all required sections unlocks `property`. *Empty:* all sections "Finish."
4. **Choose Property** — enter a Miami-Dade address (primary) or paste a listing link (secondary, parse best-effort). Calls `property-lookup` Edge Function → shows real FEMA flood zone + county parcel data. *Empty:* input only, no card.
5. **AI Analysis** — Possible / Attention / Missing buckets, **framed as factors, not verdicts** (§7). Shows the flood zone, HOA, financing considerations. Generates `gaps`.
6. **Gaps** — list with a concrete next step each; blocking vs attention. Resolving a gap = uploading a doc (real Storage) or checking an item. All blocking gaps resolved unlocks `financing`.
7. **Financing pathway** — descriptive pathway options (conventional / FHA / foreign-national / ITIN) with "what each requires." Selecting one records a **lender handoff**, does not decide for the user.
8. **Expert Marketplace** — seeded experts; "engage" creates a `handoffs` row and (mock) booking. Required for stage 7.
9. **Readiness Report** — assembled summary: profile, property, resolved/open items, cost estimate, next steps, list of handoffs made. Generates a viewable report (HTML view is fine; PDF optional).
10. **Offer → Contract → Closing → Deed** — the extension. Each is a checklist/status screen with its handoff (agent, title, closing attorney) and a clear completion action. `deed` is the terminal "Title deed recorded" celebration-but-calm screen.

---

## 7. Handoff framing (keep the architecture honest, briefly)

The demo shows the product's actual thesis: **the platform routes to a licensed human at every regulated moment and never renders the regulated conclusion itself.** This is free to build and makes the pitch stronger.

- Analysis buckets are **factors**, not rulings. Not "Credit qualifies" → instead "Credit band a lender will assess." Not "Pick the lowest-cost financing path" → instead "Financing options to review with a lender."
- Every stage marked handoff in §2 renders a **HandoffCard**: "This step is completed with a licensed [role]" + the matched expert + an "engage" action that writes a `handoffs` row.
- The Readiness Report ends with the **list of handoffs**, presented as the product's value ("we assembled your file and connected you to the right licensed professionals"), not as legal advice.

That is the extent of compliance in the POC. No legal content, no disclaimers essay. Just the routing behavior, visible.

---

## 8. Build phases (order for the CLI)

**Phase 0 — Setup** (see §9). Scaffold, connect Supabase, run migrations + seed.

**Phase 1 — Skeleton + journey engine**
- Auth (sign up / log in / session).
- `journeys` + `journey_stages` created on first login.
- Journey state machine + requirement predicates + persisted status.
- Dashboard + JourneyRail rendering locked/active/complete from real data.
- Every screen stubbed with empty state and routing. Rail gating works end to end with placeholder requirements.
- *Acceptance:* a new user lands on an empty dashboard, only `profile` is active, and completing a stub advances the rail and persists across refresh.

**Phase 2 — Profile + Property (the real first half)**
- Build Profile writes to `profiles`, derives `complexity_score`, unlocks `property`.
- `property-lookup` Edge Function: Census → FEMA → county, normalized + cached. Choose Property shows real flood zone + parcel data for a Miami-Dade address.
- *Acceptance:* real Miami-Dade address returns a real FEMA flood zone and county data, stored on the property row.

**Phase 3 — Analysis → Gaps → Report**
- Analysis buckets (factor-framed) generated from profile+property; creates `gaps`.
- Gaps screen with real document upload (Storage) to resolve blocking gaps.
- Financing pathway + Expert marketplace + handoff records.
- Readiness Report assembled.
- *Acceptance:* closing all blocking gaps + engaging a required expert generates a coherent readiness report listing handoffs.

**Phase 4 — Extension to deed (+ optional AI)**
- Offer → Contract → Closing → Deed stages with checklists + handoffs.
- Deed terminal screen.
- Optional: one real Claude call in the `analysis` function for the persona read.
- *Acceptance:* a user can walk from empty dashboard to "Title deed recorded" with every stage gated correctly.

**Phase 5 — Polish + deploy**
- Desktop layout pass, empty/loading/error states, seed realism.
- Deploy frontend (Netlify default) + confirm Edge Functions live. Share URL.

---

## 9. Setup steps (do these first)

**Prereqs**
1. Node 18+ and the Supabase CLI installed. Confirm the existing Supabase project ref and that you can log in: `supabase login`, then `supabase link --project-ref <ref>`.
2. Verify the three gov endpoints (§3) actually respond before relying on them. If the county endpoint is gated/flaky, commit to seeding parcels.

**Claude Code / CLI wiring (VS Code)**
> Two different things: frontend guidance is a *skill*; Supabase is an *MCP server*. The MCP is the genuinely useful one because it lets the CLI read your real schema and run migrations. Do not over-invest in "installing skills" as a gate; a plain Vite+React+Tailwind+supabase-js build needs no special skill.

3. **Supabase MCP** (verify exact syntax against current Supabase MCP docs; the flags move):
   - Create a Supabase **personal access token** (dashboard → account → access tokens).
   - Add the official server to Claude Code, scoped to your project, **read-only first**:
     `claude mcp add supabase -- npx -y @supabase/mcp-server-supabase@latest --project-ref=<ref> --read-only`
   - Confirm the CLI can list your tables via the MCP before proceeding. Drop `--read-only` only when you want it to run migrations.
4. **Frontend skill** (optional, nice-to-have): install your frontend/React design skill in the CLI if you have one; it improves component quality but is not required. Get the MCP working first.
5. **This file:** drop `plan.md` at the repo root. Point the CLI at it: "Read plan.md and start Phase 0, then Phase 1. Stop after Phase 1 for review."

**Scaffold (Phase 0 concretely)**
6. `npm create vite@latest` (React + TS), add Tailwind, add `@supabase/supabase-js`.
7. Put Supabase URL + anon key in `.env` (never commit the service-role key).
8. Write migrations from §5 + `seed.sql` for experts/services/templates. Apply via CLI/MCP.
9. Create `tokens.css` from the §1 palette.
10. Verify: app boots, connects to Supabase, an authed user can be created, and an empty `journeys`/`journey_stages` row set is created on first login.

---

## 10. Explicit non-goals (say no to these mid-build)

- No real payments, no real e-sign, no real MLS integration.
- No statewide expansion, no commercial real estate.
- No app *rendering* a legal/financial decision to the user. Factors + handoff only.
- No FastAPI/LangGraph/Pinecone. If the CLI proposes them, decline; Supabase covers the POC.
- No hardcoded gov dataset IDs from memory. Verify live, or seed.
