-- ============================================================================
-- 0005: autonomous "Uber for real estate" flow.
-- The user no longer walks the manual journey; the platform runs the whole deal
-- and shows only status, timeline and cost. We persist the computed plan on the
-- journey and gate a one-time buyer onboarding on the profile. Both tables already
-- have per-user RLS, so the new columns inherit it — no new policy needed.
-- ============================================================================

-- The full TransactionPlan the coordinator returns (chosen pathway, assigned
-- professionals, drafted packets, stages) + the two headline figures the user sees.
alter table public.journeys
  add column if not exists closing_cost numeric,      -- buyer cash-to-close total
  add column if not exists timeline_days integer,     -- estimated days to deed
  add column if not exists agent_plan jsonb;          -- full TransactionPlan snapshot

-- Gates the one-time onboarding: capture buyer info once, then never surface it.
alter table public.profiles
  add column if not exists onboarded boolean not null default false;
