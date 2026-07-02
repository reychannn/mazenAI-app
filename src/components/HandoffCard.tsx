import { useJourney } from '../journey/useJourney'
import type { ProfessionalRole, StageKey } from '../lib/types'
import { Button } from './Button'
import { Pill } from './Pill'

const roleLabel: Record<ProfessionalRole, string> = {
  lender: 'licensed lender',
  attorney: 'licensed attorney',
  insurance: 'licensed insurance broker',
  title: 'title company',
  inspector: 'licensed inspector',
  agent: 'licensed real estate agent',
  closing_attorney: 'closing attorney',
}

// The product thesis, made concrete (iterative_step1 §10, plan.md §7). Every
// regulated step routes to a licensed human. Copy stays plain, non-advisory.
export function HandoffCard({ role, stage }: { role: ProfessionalRole; stage: StageKey }) {
  const { experts, data, engageExpert } = useJourney()
  const match = experts.find((e) => e.role === role)
  const engaged = data.handoffs.find(
    (h) => h.stage_key === stage && h.professional_role === role && (h.status === 'engaged' || h.status === 'complete'),
  )

  return (
    <div className="card border-l-4 border-l-teal p-5">
      <div className="flex items-center gap-2">
        <span className="text-base">⚖</span>
        <h4 className="font-semibold text-ink">This step is completed with a {roleLabel[role]}.</h4>
        {engaged && <Pill variant="good">Engaged</Pill>}
      </div>
      <p className="mt-1 text-sm text-ink-soft">
        The platform prepares your file and connects you to the right professional. It does not make
        this decision for you.
      </p>
      {match && (
        <div className="mt-4 flex items-center justify-between rounded-xl bg-paper p-3">
          <div>
            <div className="text-sm font-semibold text-ink">{match.name}</div>
            <div className="text-xs text-ink-soft">{match.firm} · <span className="tnum">{match.rating}</span> ({match.reviews}) · {match.avail}</div>
          </div>
          {engaged ? <Pill variant="teal">Booked</Pill> : <Button onClick={() => engageExpert(match, stage)}>Engage</Button>}
        </div>
      )}
    </div>
  )
}
