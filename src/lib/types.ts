// TS mirrors of the Postgres schema (plan.md §5 + honest extensions).

export type StageKey =
  | 'account' | 'profile' | 'property' | 'analysis' | 'gaps' | 'financing'
  | 'experts' | 'report' | 'offer' | 'contract' | 'closing' | 'deed'

export type StageStatus = 'locked' | 'active' | 'complete'
export type Severity = 'blocking' | 'attention'
export type ProfessionalRole =
  | 'lender' | 'attorney' | 'insurance' | 'title' | 'inspector' | 'agent' | 'closing_attorney'

export interface Profile {
  user_id: string
  full_name: string | null
  dob: string | null
  citizenship: string | null
  us_status: string | null
  annual_income: number | null
  credit_band: string | null
  household: string | null
  co_buyer: string | null
  goal: string | null
  use_type: string | null
  move_timeline: string | null
  complexity_score: number | null
  sections_done: Record<string, boolean>
}

export interface PropertyRow {
  id: string
  user_id: string
  address: string | null
  unit: string | null
  folio: string | null
  area: string | null
  price: number | null
  beds: number | null
  baths: number | null
  sqft: number | null
  year_built: number | null
  type: string | null
  hoa: number | null
  flood_zone: string | null
  flood_sfha: boolean | null
  base_flood_elev: number | null
  lat: number | null
  lng: number | null
  lookup_json: unknown
  source: string | null
  deed_recorded?: boolean
  closed_at?: string | null
}

export interface Journey {
  id: string
  user_id: string
  current_stage: string   // 'browsing' | milestone key
  readiness_score: number
  readiness_band: string | null
  property_id: string | null
  analysis_generated: boolean
  financing_pathway: string | null
  report_generated: boolean
  stage_data: Record<string, Record<string, boolean>>
  primary_experts?: Record<string, string> // role -> expert_id (user's chosen primary)
}

export interface JourneyStageRow {
  id: string
  journey_id: string
  stage_key: StageKey
  status: StageStatus
  completed_at: string | null
}

export interface Gap {
  id: string
  journey_id: string
  user_id: string
  template_key: string | null
  title: string
  detail: string | null
  next_step: string | null
  severity: Severity
  category: string | null
  resolved: boolean
  resolved_via: string | null
  document_id: string | null
}

export interface Handoff {
  id: string
  journey_id: string
  user_id: string
  stage_key: StageKey
  professional_role: ProfessionalRole
  expert_id: string | null
  status: 'suggested' | 'engaged' | 'complete'
  // Client-only (not persisted): the call/meeting the buyer scheduled when engaging.
  scheduled_type?: 'call' | 'meeting'
  scheduled_at?: string
}

export interface Expert {
  id: string
  role: ProfessionalRole
  name: string
  firm: string | null
  rating: number | null
  reviews: number | null
  verified: boolean
  avail: string | null
  cost: string | null
  response: string | null
  county: string | null
  blurb: string | null
  sort: number
}

export interface Service {
  id: string
  key: string
  bucket: 'data' | 'professional' | 'platform'
  title: string
  detail: string | null
  price: number | null
  free: boolean
  sort: number
}

export interface DocumentRow {
  id: string
  user_id: string
  journey_id: string | null
  kind: string | null
  template_key?: string | null   // which gap template this document satisfies (reuse across properties)
  storage_path: string
  filename: string | null
  status: string
}

// Normalized shape returned by the property-lookup Edge Function.
export interface LookupResult {
  address: string
  unit: string | null
  folio: string | null
  area: string | null
  price: number | null
  beds: number | null
  baths: number | null
  sqft: number | null
  year_built: number | null
  type: string | null
  hoa: number | null
  flood_zone: string | null
  flood_sfha: boolean | null
  base_flood_elev: number | null
  lat: number | null
  lng: number | null
  source: 'live' | 'seed' | 'partial'
  notes: string[]
}
