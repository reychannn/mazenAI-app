-- ============================================================================
-- 0003: multi-property journeys, professional scheduling, primary professionals
--   - properties.deed_recorded / closed_at : archive a completed property so the
--     Vault can list closed deeds while the journey resets for the next property.
--   - handoffs.scheduled_type / scheduled_at : persist the call/meeting a buyer
--     books when engaging a professional.
--   - journeys.primary_experts : the buyer's chosen primary professional per role
--     (user-level; survives resetting the journey for a new property).
-- All three tables already have owner RLS ("own properties/handoffs/journey"),
-- so no new policies are needed.
-- ============================================================================

alter table public.properties
  add column if not exists deed_recorded boolean not null default false,
  add column if not exists closed_at timestamptz;

create index if not exists properties_closed_idx
  on public.properties (user_id, deed_recorded);

alter table public.handoffs
  add column if not exists scheduled_type text,   -- 'call' | 'meeting'
  add column if not exists scheduled_at text;      -- human-readable slot, e.g. "Fri, Jul 10 at 10:00 AM"

alter table public.journeys
  add column if not exists primary_experts jsonb not null default '{}'::jsonb;
