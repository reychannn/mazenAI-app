// The 9-step buyer spine that drives the Home horizontal tracker. This is a finer
// view of the 6 MILESTONES: the get_ready milestone is expanded into its four
// readiness sub-steps (readinessSteps). Status is derived from the same journey data
// with the same complete/active/locked walk as computeMilestones, so at most one step
// is 'active', everything before it 'complete', everything after 'locked'.
import type { JourneyData } from './requirements'
import { checklistComplete, readinessSteps } from './milestones'
import type { StageStatus } from '../lib/types'

export type StepKey =
  | 'select' | 'readiness' | 'gaps' | 'financing' | 'report'
  | 'offer' | 'contract' | 'close' | 'deed'

export interface StepDef {
  key: StepKey
  label: string
  short: string // compact label shown under the tracker node
}

// Tapping a tracker node opens the journey screen at that step: /journey?focus=<key>.
export const STEPS: StepDef[] = [
  { key: 'select', label: 'Select property', short: 'Property' },
  { key: 'readiness', label: 'Your readiness', short: 'Readiness' },
  { key: 'gaps', label: 'Close gaps', short: 'Gaps' },
  { key: 'financing', label: 'Choose financing', short: 'Financing' },
  { key: 'report', label: 'Readiness report', short: 'Report' },
  { key: 'offer', label: 'Make an offer', short: 'Offer' },
  { key: 'contract', label: 'Under contract', short: 'Contract' },
  { key: 'close', label: 'Close', short: 'Close' },
  { key: 'deed', label: 'Deed recorded', short: 'Deed' },
]

export interface ComputedStep extends StepDef {
  status: StageStatus
}

function isDone(key: StepKey, d: JourneyData): boolean {
  const r = readinessSteps(d)
  switch (key) {
    case 'select':
      return Boolean(d.journey?.property_id && d.property)
    case 'readiness':
      return r.analysis
    case 'gaps':
      return r.gaps
    case 'financing':
      return r.financing
    case 'report':
      return r.report
    case 'offer':
      return checklistComplete(d, 'offer')
    case 'contract':
      return checklistComplete(d, 'contract')
    case 'close':
      return checklistComplete(d, 'closing')
    case 'deed':
      return checklistComplete(d, 'deed')
  }
}

// Ordered complete/active/locked walk. Before a property is selected only step 1
// ('select') is active - the whole path previews as locked ahead of it.
export function computeSteps(d: JourneyData): ComputedStep[] {
  const out: ComputedStep[] = []
  let unlocked = true
  for (const s of STEPS) {
    if (!unlocked) {
      out.push({ ...s, status: 'locked' })
      continue
    }
    if (isDone(s.key, d)) {
      out.push({ ...s, status: 'complete' })
    } else {
      out.push({ ...s, status: 'active' })
      unlocked = false
    }
  }
  return out
}

// Index of the active step (or the last step if everything is complete).
export function activeStepIndex(steps: ComputedStep[]): number {
  const i = steps.findIndex((s) => s.status === 'active')
  return i === -1 ? steps.length - 1 : i
}
