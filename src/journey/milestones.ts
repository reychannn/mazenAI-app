// Six transaction milestones (iterative_step1 §3, §11). Pre-selection there is
// no gating and no progression: the app is in 'browsing' mode. Selecting a
// property is the only hard gate; it flips to 'transaction' mode and the map
// appears. Milestones gate in order after that.
import type { JourneyData } from './requirements'
import { CHECKLISTS } from './requirements'
import type { ProfessionalRole, StageKey, StageStatus } from '../lib/types'

export type MilestoneKey = 'selected' | 'get_ready' | 'offer' | 'contract' | 'close' | 'deed'

export interface MilestoneDef {
  key: MilestoneKey
  label: string
  route: string
  handoffRole?: ProfessionalRole
  handoffLabel?: string
  // stage_data key + checklist stage this milestone reads (offer/contract/closing/deed)
  checklistStage?: StageKey
}

export const MILESTONES: MilestoneDef[] = [
  { key: 'selected', label: 'Selected', route: '/ready' },
  { key: 'get_ready', label: 'Get ready', route: '/ready' },
  { key: 'offer', label: 'Make an offer', route: '/offer', handoffRole: 'agent', handoffLabel: 'a licensed agent', checklistStage: 'offer' },
  { key: 'contract', label: 'Under contract', route: '/contract', handoffRole: 'title', handoffLabel: 'a title company', checklistStage: 'contract' },
  { key: 'close', label: 'Close', route: '/close', handoffRole: 'closing_attorney', handoffLabel: 'a closing attorney', checklistStage: 'closing' },
  { key: 'deed', label: 'Deed recorded', route: '/deed' },
]

export const milestoneByKey = (k: MilestoneKey) => MILESTONES.find((m) => m.key === k)!

function checklistComplete(d: JourneyData, stage: StageKey): boolean {
  const items = CHECKLISTS[stage] ?? []
  const state = d.journey?.stage_data?.[stage] ?? {}
  return items.length > 0 && items.every((i) => state[i.id] === true)
}

function met(key: MilestoneKey, d: JourneyData): boolean {
  switch (key) {
    case 'selected':
      return Boolean(d.journey?.property_id && d.property)
    case 'get_ready':
      return Boolean(d.journey?.report_generated)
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

export interface ComputedMilestone {
  key: MilestoneKey
  status: StageStatus
}

export interface MilestoneState {
  mode: 'browsing' | 'transaction'
  milestones: ComputedMilestone[]
  current: MilestoneKey
}

export function computeMilestones(d: JourneyData): MilestoneState {
  const selected = Boolean(d.journey?.property_id && d.property)
  if (!selected) {
    return {
      mode: 'browsing',
      milestones: MILESTONES.map((m) => ({ key: m.key, status: 'locked' as StageStatus })),
      current: 'selected',
    }
  }

  const out: ComputedMilestone[] = []
  let unlocked = true
  let current: MilestoneKey = 'deed'
  let foundActive = false

  for (const m of MILESTONES) {
    if (!unlocked) { out.push({ key: m.key, status: 'locked' }); continue }
    if (met(m.key, d)) {
      out.push({ key: m.key, status: 'complete' })
    } else {
      out.push({ key: m.key, status: 'active' })
      if (!foundActive) { current = m.key; foundActive = true }
      unlocked = false
    }
  }
  if (!foundActive) current = 'deed'
  return { mode: 'transaction', milestones: out, current }
}

// Readiness sub-progress inside milestone 2 (drives the Get ready ring).
export function readinessProgress(d: JourneyData): { score: number; band: string } {
  let steps = 0
  const total = 4
  if (d.journey?.analysis_generated) steps++
  if (d.gaps.length > 0 && d.gaps.filter((g) => g.severity === 'blocking' && !g.resolved).length === 0) steps++
  if (d.journey?.financing_pathway) steps++
  if (d.journey?.report_generated) steps++
  const score = Math.round((steps / total) * 100)
  const band =
    score >= 100 ? 'Ready' : score >= 75 ? 'Nearly ready' : score >= 50 ? 'On track' : score >= 25 ? 'Getting started' : 'Just beginning'
  return { score, band }
}
