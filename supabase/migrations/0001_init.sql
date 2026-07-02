-- ============================================================================
-- EVOLVV / PropClose buyer POC: schema, RLS, first-login trigger
-- Mirrors plan.md §5 (first cut) with a few honest extensions:
--   journeys.analysis_generated / report_generated / financing_pathway / stage_data
--   (these persist the flags that action-only stages gate on).
-- RLS: a user reads/writes only rows where user_id = auth.uid().
-- Seed/reference tables (experts, services) are read-only to authenticated users.
-- ============================================================================

-- ---------- profiles: one per auth user -------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  full_name text,
  dob text,
  citizenship text,
  us_status text,                       -- 'H-1B' | 'ITIN' | 'citizen' | ...
  annual_income int,
  credit_band text,                     -- 'excellent' | 'good' | 'fair' | 'thin/none'
  household text,
  co_buyer text,
  goal text,
  use_type text,                        -- 'primary' | 'second_home' | 'investment'
  move_timeline text,
  complexity_score int,                 -- derived; the persona read
  sections_done jsonb not null default '{}'::jsonb,  -- which profile sections are complete
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- properties: chosen property + cached external lookups -----------
create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  address text,
  unit text,
  folio text,
  area text,
  price int,
  beds int,
  baths numeric,
  sqft int,
  year_built int,
  type text,
  hoa int,                              -- seeded / estimate (not in county data)
  flood_zone text,                      -- from FEMA
  flood_sfha boolean,                   -- special flood hazard area
  base_flood_elev numeric,
  lat numeric,
  lng numeric,
  lookup_json jsonb,                    -- raw normalized Census + FEMA + county
  source text,                          -- 'live' | 'seed'
  created_at timestamptz not null default now()
);
create index if not exists properties_user_idx on public.properties (user_id);

-- ---------- journeys: one active journey per user (POC: 1:1) -----------------
create table if not exists public.journeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users on delete cascade,
  current_stage text not null default 'browsing',
  readiness_score int not null default 0,
  readiness_band text,
  property_id uuid references public.properties on delete set null,
  analysis_generated boolean not null default false,
  financing_pathway text,               -- selected pathway key (records lender handoff)
  report_generated boolean not null default false,
  stage_data jsonb not null default '{}'::jsonb,  -- checklist state for offer/contract/closing/deed
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- journey_stages: per-stage status (gating survives refresh) -------
create table if not exists public.journey_stages (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references public.journeys on delete cascade,
  stage_key text not null,
  status text not null default 'locked',  -- locked | active | complete
  completed_at timestamptz,
  unique (journey_id, stage_key)
);
create index if not exists journey_stages_journey_idx on public.journey_stages (journey_id);

-- ---------- gaps: generated for this journey --------------------------------
create table if not exists public.gaps (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references public.journeys on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  template_key text,
  title text not null,
  detail text,
  next_step text,
  severity text not null default 'attention',  -- blocking | attention
  category text,
  resolved boolean not null default false,
  resolved_via text,                    -- 'upload' | 'check'
  document_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists gaps_journey_idx on public.gaps (journey_id);

-- ---------- documents: Supabase Storage keys --------------------------------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  journey_id uuid references public.journeys on delete cascade,
  kind text,
  storage_path text not null,
  filename text,
  status text not null default 'uploaded',
  created_at timestamptz not null default now()
);
create index if not exists documents_journey_idx on public.documents (journey_id);

-- ---------- handoffs: the compliance firewall, made concrete ----------------
create table if not exists public.handoffs (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references public.journeys on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  stage_key text not null,
  professional_role text not null,     -- lender | attorney | insurance | title | agent | closing_attorney
  expert_id uuid,
  status text not null default 'suggested',  -- suggested | engaged | complete
  created_at timestamptz not null default now()
);
create index if not exists handoffs_journey_idx on public.handoffs (journey_id);

-- ---------- experts: seed / reference (read-only to users) ------------------
create table if not exists public.experts (
  id uuid primary key default gen_random_uuid(),
  role text not null,                   -- lender | attorney | insurance | title | inspector | agent | closing_attorney
  name text not null,
  firm text,
  rating numeric,
  reviews int,
  verified boolean default true,
  avail text,
  cost text,
  response text,
  county text default 'Miami-Dade',
  blurb text,
  sort int default 0
);

-- ---------- services: seed / reference (cost transparency) ------------------
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  bucket text,                          -- data | professional | platform
  title text not null,
  detail text,
  price int,
  free boolean default false,
  sort int default 0
);

-- ============================================================================
-- Row Level Security
-- ============================================================================
alter table public.profiles       enable row level security;
alter table public.properties     enable row level security;
alter table public.journeys       enable row level security;
alter table public.journey_stages enable row level security;
alter table public.gaps           enable row level security;
alter table public.documents      enable row level security;
alter table public.handoffs       enable row level security;
alter table public.experts        enable row level security;
alter table public.services       enable row level security;

-- Owner policies: user_id = auth.uid()
create policy "own profile"    on public.profiles   for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own properties" on public.properties for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own journey"    on public.journeys   for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own gaps"       on public.gaps       for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own documents"  on public.documents  for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own handoffs"   on public.handoffs   for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- journey_stages: scoped through the owning journey
create policy "own journey stages" on public.journey_stages for all
  using (exists (select 1 from public.journeys j
                 where j.id = journey_stages.journey_id and j.user_id = auth.uid()))
  with check (exists (select 1 from public.journeys j
                 where j.id = journey_stages.journey_id and j.user_id = auth.uid()));

-- Reference tables: read-only to any authenticated user
create policy "read experts"  on public.experts  for select using (auth.role() = 'authenticated');
create policy "read services" on public.services for select using (auth.role() = 'authenticated');

-- ============================================================================
-- First-login bootstrap: profile + journey + 12 journey_stages
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jid uuid;
  -- Six transaction milestones (iterative_step1 §3). Pre-selection the app is in
  -- 'browsing' mode with no progression, so every milestone starts locked.
  milestone_keys text[] := array[
    'selected','get_ready','offer','contract','close','deed'
  ];
  k text;
begin
  insert into public.profiles (user_id) values (new.id)
    on conflict (user_id) do nothing;

  insert into public.journeys (user_id, current_stage)
    values (new.id, 'browsing')
    on conflict (user_id) do nothing
    returning id into jid;

  if jid is not null then
    foreach k in array milestone_keys loop
      insert into public.journey_stages (journey_id, stage_key, status)
      values (jid, k, 'locked')
      on conflict (journey_id, stage_key) do nothing;
    end loop;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
