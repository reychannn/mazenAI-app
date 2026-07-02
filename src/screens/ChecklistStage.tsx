import { useNavigate } from 'react-router-dom'
import { useJourney } from '../journey/useJourney'
import { PageHeader } from '../components/Shell'
import { EmptyState } from '../components/EmptyState'
import { HandoffCard } from '../components/HandoffCard'
import { Button } from '../components/Button'
import { Pill } from '../components/Pill'
import { CHECKLISTS } from '../journey/requirements'
import { MILESTONES } from '../journey/milestones'
import type { StageKey } from '../lib/types'

// Offer -> Under contract -> Close: a checklist plus the licensed-human handoff.
export function ChecklistStage({ stage }: { stage: StageKey }) {
  const { data, setChecklistItem, milestoneStatus, mode } = useJourney()
  const nav = useNavigate()

  const milestone = MILESTONES.find((m) => m.checklistStage === stage)!
  const idx = MILESTONES.findIndex((m) => m.key === milestone.key)
  const nextMilestone = MILESTONES[idx + 1]
  const items = CHECKLISTS[stage] ?? []
  const state = data.journey?.stage_data?.[stage] ?? {}
  const status = milestoneStatus(milestone.key)
  const complete = status === 'complete'
  const locked = status === 'locked'

  if (mode !== 'transaction') {
    return (
      <>
        <PageHeader title={milestone.label} />
        <EmptyState icon="🧭" title="Select a home to begin your journey"
          action={<Button onClick={() => nav('/')}>Browse homes</Button>} />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={milestone.label}
        right={<Pill variant={complete ? 'good' : locked ? 'neutral' : 'attention'}>
          {complete ? 'Complete' : locked ? 'Locked' : 'In progress'}
        </Pill>}
      />

      {locked && (
        <div className="card mb-5 p-4 text-sm text-ink-soft">This step unlocks once you finish the previous milestone.</div>
      )}

      <div className="card p-5">
        <h3 className="mb-3 font-semibold text-ink">Checklist</h3>
        <div className="space-y-2">
          {items.map((it) => {
            const done = state[it.id] === true
            return (
              <label key={it.id} className={`flex items-center gap-3 rounded-xl border p-3 ${done ? 'border-teal bg-teal-50' : 'border-line'} ${locked ? 'opacity-60' : 'cursor-pointer'}`}>
                <input
                  type="checkbox" checked={done} disabled={locked}
                  onChange={(e) => setChecklistItem(stage, it.id, e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                <span className={`text-sm ${done ? 'text-ink' : 'text-ink-soft'}`}>{it.label}</span>
              </label>
            )
          })}
        </div>
      </div>

      {milestone.handoffRole && (
        <div className="mt-5"><HandoffCard role={milestone.handoffRole} stage={stage} /></div>
      )}

      {nextMilestone && (
        <div className="mt-6 flex justify-end">
          <Button onClick={() => nav(nextMilestone.route)} disabled={!complete}>
            {complete ? `Continue: ${nextMilestone.label} →` : 'Complete the checklist to continue'}
          </Button>
        </div>
      )}
    </>
  )
}
