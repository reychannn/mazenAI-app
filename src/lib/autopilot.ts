// Client-side support for the autonomous ("Uber for real estate") run.
//
// The real plan comes from the backend POST /transaction/run. When the agent API
// isn't configured (or the call fails) we build an equivalent plan locally so the
// demo still plays end-to-end — this is the "else mock" half of "live where keys
// exist, else mock". It mirrors the backend coordinator's shape and role logic.

import type {
  Expert, PlanProfessional, Profile, PropertyRow, StageKey, TransactionPlan,
} from './types'

// Pacing for the demo. Each stage plays several granular substeps so the user can
// watch what's happening; a short beat separates stages. A real close takes weeks —
// this compresses it while staying detailed.
export const SUBSTEP_DELAY_MS = 2600
export const STAGE_DELAY_MS = 900

// Which transaction stage each auto-assigned professional is engaged at. Maps the
// professional role to the StageKey the existing handoff/journey machine expects.
export const ROLE_STAGE: Record<string, StageKey> = {
  lender: 'financing',
  inspector: 'gaps',
  attorney: 'gaps',
  insurance: 'gaps',
  title: 'contract',
  agent: 'offer',
  closing_attorney: 'closing',
}

// Illustrative per-role price folded into the single closing-cost figure (mirrors
// backend professionals.ROLE_SERVICE_PRICE).
const ROLE_COST: Record<string, number> = {
  lender: 0, agent: 0, attorney: 450, inspector: 450, title: 1800,
  closing_attorney: 1800, insurance: 3200,
}
const ROLE_ETA: Record<string, number> = {
  lender: 5, agent: 3, inspector: 4, attorney: 3, title: 7, insurance: 2, closing_attorney: 5,
}

function isForeign(status?: string | null): boolean {
  const s = (status ?? '').toLowerCase()
  return s.includes('foreign') || s.includes('non-resident') || s.includes('nonresident')
}

// The stage sequence the user watches — identical labels to the backend coordinator.
export const PLAN_STAGES = [
  { key: 'financing', label: 'Arranging your financing', eta_days: 5 },
  { key: 'documents', label: 'Preparing your documents', eta_days: 4 },
  { key: 'offer', label: 'Submitting your offer', eta_days: 3 },
  { key: 'contract', label: 'Under contract', eta_days: 7 },
  { key: 'closing', label: 'Closing with the attorney', eta_days: 21 },
  { key: 'deed', label: 'Recording your title deed', eta_days: 2 },
] as const

function pickPathway(profile: Profile | null, property: PropertyRow | null): { key: string; name: string } {
  const foreign = isForeign(profile?.us_status)
  const investment = (profile?.use_type ?? '').toLowerCase() === 'investment'
  if (foreign) return { key: 'foreign_national', name: 'Foreign national' }
  if ((profile?.us_status ?? '').toLowerCase().includes('itin')) return { key: 'itin', name: 'ITIN' }
  if (investment) return { key: 'dscr', name: 'DSCR' }
  return { key: 'conventional', name: 'Conventional' }
}

// Which professional roles the deal needs — the platform decides, not the user
// (mirrors backend professionals.required_roles).
export function requiredRoles(profile: Profile | null, property: PropertyRow | null): string[] {
  const roles = ['lender', 'agent', 'inspector', 'title', 'closing_attorney']
  const foreign = isForeign(profile?.us_status)
  const condo = (property?.type ?? '').toLowerCase().includes('condo')
  if (foreign || condo) roles.splice(2, 0, 'attorney')
  if (property?.flood_sfha) roles.splice(2, 0, 'insurance')
  return Array.from(new Set(roles))
}

// Fastest responder first, then best rating (mirrors backend professionals.match).
function responseHours(text?: string | null): number {
  const s = (text ?? '').toLowerCase()
  const h = s.match(/(\d+(?:\.\d+)?)\s*h/)
  if (h) return parseFloat(h[1])
  const d = s.match(/(\d+(?:\.\d+)?)\s*day/)
  if (d) return parseFloat(d[1]) * 24
  if (s.includes('on demand') || s.includes('same day')) return 1
  if (s.includes('this week')) return 120
  if (s.includes('next')) return 96
  return 1e9
}

export function assignProfessionals(roles: string[], experts: Expert[]): PlanProfessional[] {
  const out: PlanProfessional[] = []
  for (const role of roles) {
    const candidates = experts
      .filter((e) => e.role === role)
      .sort((a, b) => responseHours(a.response ?? a.avail) - responseHours(b.response ?? b.avail)
        || (b.rating ?? 0) - (a.rating ?? 0))
    const best = candidates[0]
    if (!best) continue
    out.push({
      role: role as PlanProfessional['role'],
      expert_id: best.id,
      name: best.name,
      firm: best.firm,
      cost: ROLE_COST[role] ?? 0,
      cost_label: best.cost,
      eta_days: ROLE_ETA[role] ?? 3,
      response: best.response,
    })
  }
  return out
}

// Granular, human-readable substeps shown ticking under the active stage — the
// "doc sent to Alex, moved to X" detail the user watches. Where a real registry or
// standard applies (Onfido KYC, Plaid, Qualia title, CertifID wire check, Florida
// Remote Online Notarization per Fla. Stat. §117, Miami-Dade Clerk e-recording via
// Simplifile), it is named so the flow reads as authentic.
export function stageSubsteps(stageKey: string, plan: TransactionPlan | null): string[] {
  const pros = plan?.professionals ?? []
  const who = (role: string, fallback: string) => {
    const p = pros.find((x) => x.role === role)
    return p?.name ? `${p.name}${p.firm ? ` at ${p.firm}` : ''}` : fallback
  }
  const pathway = plan?.chosen_pathway?.name ?? 'your financing'

  switch (stageKey) {
    case 'financing':
      return [
        'Verifying your identity securely (Onfido)',
        'Confirming income and assets (Plaid)',
        `Matched you to ${who('lender', 'a specialist lender')} — sending your file`,
        'Comparing programs across 150+ investors (Polly)',
        `Locked the ${pathway} route`,
      ]
    case 'documents':
      return [
        'Assembling your Transaction Readiness Packet',
        `Sent your file to ${who('attorney', who('lender', 'your specialist'))} for review`,
        'Opening title search (Qualia)',
        'Running FIRPTA / SB 264 compliance checks',
        'Packet reviewed and approved',
      ]
    case 'offer':
      return [
        `${who('agent', 'your buyer’s agent')} prepared the offer packet`,
        'Submitted your offer to the seller’s agent',
        'Offer accepted — opening escrow',
      ]
    case 'contract':
      return [
        'Purchase contract drafted and e-signed',
        'Escrow deposit confirmed',
        `Title commitment issued by ${who('title', 'the title company')}`,
        'Verifying wire instructions (CertifID)',
      ]
    case 'closing':
      return [
        `Inspection completed by ${who('inspector', 'a licensed inspector')}`,
        `Insurance binder placed by ${who('insurance', 'your insurance broker')}`,
        'Cleared to close — Closing Disclosure issued',
        `Scheduling remote online notarization with ${who('closing_attorney', 'the closing attorney')}`,
      ]
    case 'deed':
      return [
        'Deed signed & notarized remotely (RON, Fla. Stat. §117.201)',
        'Submitted to the Miami-Dade Clerk via Simplifile e-recording',
        'Recorded with the County Recorder — same day',
        'Title deed issued in your name',
      ]
    default:
      return []
  }
}

// A document the platform asks the buyer for once, up front, before it runs the
// deal. The set is shaped by the buyer's profile (like the pathway is).
export interface DocReq { key: string; label: string; hint?: string }

export function requiredDocuments(profile: Profile | null, property: PropertyRow | null): DocReq[] {
  const status = (profile?.us_status ?? '').toLowerCase()
  const foreign = isForeign(status)
  const itin = status.includes('itin')
  const investment = (profile?.use_type ?? '').toLowerCase() === 'investment'

  const docs: DocReq[] = [
    { key: 'government_id', label: 'Government ID or passport', hint: 'Photo page' },
    { key: 'proof_of_funds', label: 'Proof of funds', hint: 'Recent bank statement' },
    { key: 'income', label: 'Income documentation', hint: 'Pay stubs or tax returns' },
  ]
  if (foreign) {
    docs.push({ key: 'visa', label: 'Visa / immigration status', hint: 'If applicable' })
    docs.push({ key: 'foreign_income', label: 'Foreign income documents', hint: 'Translated if needed' })
  }
  if (itin) docs.push({ key: 'itin_letter', label: 'ITIN assignment letter' })
  if (investment) docs.push({ key: 'rent_roll', label: 'Projected rent / lease', hint: 'For DSCR' })
  return docs
}

// Build a full plan locally when the backend is unavailable.
export function buildMockPlan(
  profile: Profile | null,
  property: PropertyRow | null,
  experts: Expert[],
): TransactionPlan {
  const price = Number(property?.price ?? 0)
  const down = Math.round(price * 0.2)
  const closingCosts = Math.round(price * 0.03)   // closing costs & taxes (excl. down payment)
  const closing_cost = price > 0 ? down + closingCosts : null
  const platform_fee = 490 + Math.min(price * 0.0025, 2500)
  const complexity = Number(profile?.complexity_score ?? 0)
  const pathway = pickPathway(profile, property)
  const roles = requiredRoles(profile, property)
  const professionals = assignProfessionals(roles, experts)
  const proDays = professionals.reduce((s, p) => s + p.eta_days, 0)
  const timeline_days =
    PLAN_STAGES.reduce((s, st) => s + st.eta_days, 0) + Math.floor(proDays / 3) + Math.floor(complexity / 25)

  return {
    closing_cost,
    additional_costs: price > 0 ? closingCosts : null,
    platform_fee: Math.round(platform_fee),
    timeline_days,
    chosen_pathway: pathway,
    stages: PLAN_STAGES.map((s) => ({ ...s })),
    professionals,
    drafts: professionals.map((p) => ({
      role: p.role,
      subject: `[PropClose] ${p.role.replace('_', ' ')} — ${property?.address ?? 'your property'}`,
      body:
        `Prepared for ${p.name ?? 'the professional'} (${p.firm ?? ''}).\n` +
        `Buyer: ${profile?.full_name ?? 'the buyer'} · Status: ${profile?.us_status ?? 'not stated'}\n` +
        `Property: ${property?.address ?? 'the selected property'} · ${property?.type ?? 'property'} · ` +
        `$${price.toLocaleString()}\nFinancing route: ${pathway.name}\n\n` +
        `The platform has assembled the full file. Please review, attest, and sign.`,
    })),
    live: false,
  }
}
