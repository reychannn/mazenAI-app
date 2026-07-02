import type { Journey, Profile, PropertyRow, Gap, Handoff, StageKey } from '../lib/types'

// Everything the milestone/readiness logic reads. Assembled once on load.
export interface JourneyData {
  journey: Journey | null
  profile: Profile | null
  property: PropertyRow | null
  gaps: Gap[]
  handoffs: Handoff[]
}

// Profile is optional-but-encouraged (iterative_step1 §2). These sections drive
// the complexity read and the Fit score, but do not gate anything.
export const PROFILE_SECTIONS = ['identity', 'residency', 'income', 'family', 'goals', 'timeline'] as const
export type ProfileSection = (typeof PROFILE_SECTIONS)[number]

export function profileComplete(p: Profile | null): boolean {
  if (!p) return false
  return PROFILE_SECTIONS.every((s) => p.sections_done?.[s] === true)
}

// Checklist item ids for the transaction milestones (offer -> deed). Keyed by the
// checklist stage stored in journeys.stage_data.
export const CHECKLISTS: Partial<Record<StageKey, { id: string; label: string }[]>> = {
  offer: [
    { id: 'price', label: 'Offer price and terms set' },
    { id: 'preapproval', label: 'Pre-approval attached' },
    { id: 'agent', label: 'Agent reviewed the packet' },
  ],
  contract: [
    { id: 'signed', label: 'Purchase contract signed' },
    { id: 'escrow', label: 'Escrow deposit confirmed' },
    { id: 'title_open', label: 'Title order opened' },
  ],
  closing: [
    { id: 'inspection', label: 'Inspection completed' },
    { id: 'insurance', label: 'Insurance binder in place' },
    { id: 'clear_to_close', label: 'Cleared to close' },
    { id: 'funds', label: 'Closing funds arranged, wire safe' },
  ],
  deed: [
    { id: 'recorded', label: 'Deed recorded with the Clerk of Court' },
  ],
}
