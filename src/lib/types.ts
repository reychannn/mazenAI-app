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
  onboarded?: boolean          // one-time buyer onboarding completed (0005)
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
  // Autonomous flow (0005): the computed plan + the two headline figures shown to the user.
  closing_cost?: number | null
  timeline_days?: number | null
  agent_plan?: TransactionPlan | null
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

// Miami-Dade county intelligence bundle attached to a property lookup.
export interface PropertyIntelligence {
  ownership?: {
    owners?: string[]
    parent_folio?: string | null
    county_flood_zone?: string | null
    ground_elev_ft?: number | null
  }
  zoning?: {
    municipality?: string | null
    zone?: string | null
    zone_desc?: string | null
    general_use?: string | null
    max_height?: number | string | null
    far?: number | string | null
    mixed_use?: string | null
  }
  land_use?: { description?: string | null }
  jurisdiction?: { name?: string | null; fips?: number | null }
  permits?: {
    count?: number
    recent?: Array<{ number?: string; type?: string; description?: string; use?: string; issued?: number | string | null; value?: number | null }>
  }
  code_violations?: {
    open_count?: number
    items?: Array<{ case?: string; type?: string; violation?: string; opened?: number | string | null }>
  }
  environmental?: {
    in_wetland?: boolean | null
    wetland_basin?: string | null
    near_coastal_control_line?: boolean | null
    ground_elevation_ft?: number | null
  }
  hazards?: {
    hurricane_evac_category?: number | null
    hurricane_evac_zone?: string | null
    storm_surge_zone?: string | null
    county_flood_zone?: string | null
  }
  provenance?: { sources?: string[]; county?: string; fetched_at?: string }
}

// Normalized shape returned by the property-lookup service (+ county intelligence).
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
  intelligence?: PropertyIntelligence
}

// Deterministic finance context from the backend (cost model + live rates).
export interface FinanceScenario {
  annual_rate: number
  down_payment: number
  loan: number
  insurance_annual: number
  monthly_total: number
  cash_to_close_total: number
  monthly_detail?: Record<string, number>
}

export interface FinanceEstimate {
  fit?: { score: number; band: string; notes?: string[]; components?: Record<string, number> }
  rates?: { rate_30?: number | null; rate_15?: number | null; treasury_10?: number | null; as_of?: string | null; source?: string; live?: boolean }
  loan_limits?: { conforming_one_unit?: number; fha_one_unit?: number; va_note?: string; reference_year?: number; confirm?: boolean; source?: string }
  loan_size?: { is_jumbo?: boolean; over_fha_limit?: boolean; conforming_one_unit?: number; fha_one_unit?: number }
  assumptions?: string[]
  price?: number
  down_payment?: number
  loan?: number
  cash_to_close?: {
    total?: number
    down_payment?: number
    buyer_closing_costs?: number
    prepaids?: number
    reserves?: number
    deed_doc_stamp_seller?: number
    closing_cost_detail?: Record<string, number>
  }
  scenarios?: { best: FinanceScenario; expected: FinanceScenario; worst: FinanceScenario }
  pathways?: Array<{ key: string; name: string; eligible: boolean; reasons?: string[] }>
}

// Cited legal context from the Legal agent.
export interface LegalContext {
  passages?: Array<{ title: string; citation: string; text: string; law_type?: string }>
  domains?: string[]
  compliance_score?: number | null
  confidence?: string | null
}

// A professional the platform auto-assigned (the user never picks these).
export interface PlanProfessional {
  role: ProfessionalRole
  expert_id: string
  name: string | null
  firm: string | null
  cost: number          // illustrative role price folded into closing cost
  cost_label?: string | null
  eta_days: number
  response?: string | null
}

// A packet the platform drafted and "sends" to a professional for signature.
export interface PlanDraft {
  role: string
  subject: string
  body: string
  to?: string
}

// One platform-run stage of the transaction (shown as the status feed).
export interface PlanStage {
  key: string
  label: string
  eta_days: number
}

// The full autonomous run returned by POST /transaction/run. The user is shown
// only closing_cost, platform_fee, timeline_days and the stage labels.
export interface TransactionPlan {
  closing_cost: number | null
  cash_to_close?: FinanceEstimate['cash_to_close']
  additional_costs?: number | null   // closing costs & taxes (excludes the down payment)
  monthly_piti_range?: [number, number] | null
  platform_fee: number
  timeline_days: number
  chosen_pathway: { key: string; name: string }
  stages: PlanStage[]
  professionals: PlanProfessional[]
  drafts: PlanDraft[]
  documents?: { key: string; label: string }[]   // docs the buyer provided up front
  internal_flags?: string[]   // computed but NOT displayed to the user
  live?: boolean
}
