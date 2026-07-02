# EVOLVV / PropClose — Buyer-Side POC

A buyer-only proof-of-concept: a React + Supabase web app that walks a Miami-Dade
buyer from first app-open to **title deed recorded**, gated by a real journey
state machine, with **live Miami-Dade government data** (FEMA flood zone + county
parcel) and everything else seeded. Demo artifact — see `plan.md` for the full spec.

## Stack
- **Frontend:** React + TypeScript (Vite) + Tailwind + `@supabase/supabase-js`
- **Backend:** Supabase — Auth, Postgres + RLS, Storage, one Edge Function (`property-lookup`)
- No FastAPI / LangGraph / Pinecone / Claude call (analysis is a deterministic stub)

## Live data (verified 2026-07-01)
The frontend never calls a gov API directly — everything routes through the
`property-lookup` Edge Function, which chains and normalizes:
| Source | Endpoint | Returns |
|---|---|---|
| Census Geocoder | `geocoding.geo.census.gov` | address → lat/lng |
| FEMA flood zone | Esri-hosted FEMA NFHL mirror | FLD_ZONE, SFHA, base flood elevation |
| Miami-Dade Property Appraiser | `PaGISView` (MDPublisher ArcGIS) | folio, beds/baths, sqft, year, use, last sale |

HOA dues (not in county data) are estimated and clearly labeled. A few real
Brickell parcels are seeded in the function as a showtime fallback.

## Setup
1. **Env:** `cp .env.example .env`, fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
   (anon key only — never the service-role key).
2. **Install:** `npm install`
3. **Database:** apply migrations + seed to your Supabase project:
   ```bash
   supabase link --project-ref <ref>
   supabase db push            # applies supabase/migrations/*
   psql "$DATABASE_URL" -f supabase/seed.sql   # or run seed.sql in the SQL editor
   ```
4. **Edge Function:** `supabase functions deploy property-lookup`
5. **Run:** `npm run dev` → http://localhost:5173

## The journey (12 stages)
`account → profile → property → analysis → gaps → financing → experts → report →
offer → contract → closing → deed`

Gating is derived from persisted data (`src/journey/requirements.ts` is the single
source of truth) and reconciled back to Postgres, so it survives refresh/login.
Every regulated stage renders a **HandoffCard** — the platform prepares, a licensed
human decides.

## Structure
```
src/
  journey/     stages.ts · requirements.ts · useJourney.tsx  (the spine)
  screens/     Auth · Dashboard · Profile · ChooseProperty · Analysis · Gaps ·
               Financing · Experts · Report · ChecklistStage · Deed
  components/  JourneyRail · Ring · Pill · PropertyCard · GapRow · ExpertCard ·
               HandoffCard · EmptyState · AppShell · Button
  lib/         supabaseClient · api · analysis (stub engine) · types
supabase/
  migrations/  0001_init.sql (schema + RLS + first-login trigger) · 0002_storage.sql
  functions/   property-lookup/
  seed.sql     experts + cost-transparency services
```
