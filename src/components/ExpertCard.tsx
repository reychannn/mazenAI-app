import { useJourney } from '../journey/useJourney'
import type { Expert, StageKey } from '../lib/types'
import { Button } from './Button'
import { Pill } from './Pill'

const roleName: Record<string, string> = {
  lender: 'Lender', attorney: 'Attorney', insurance: 'Insurance',
  title: 'Title', inspector: 'Inspector', agent: 'Agent', closing_attorney: 'Closing attorney',
}

export function ExpertCard({ expert, stage = 'experts' }: { expert: Expert; stage?: StageKey }) {
  const { data, engageExpert } = useJourney()
  const engaged = data.handoffs.find(
    (h) => h.expert_id === expert.id && (h.status === 'engaged' || h.status === 'complete'),
  )
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <Pill variant="ink">{roleName[expert.role] ?? expert.role}</Pill>
        {expert.verified && <span className="text-xs text-teal-600">✓ Verified</span>}
      </div>
      <h4 className="mt-3 font-semibold text-ink">{expert.name}</h4>
      <div className="text-xs text-ink-soft">{expert.firm}</div>
      {expert.blurb && <p className="mt-2 text-sm text-ink-soft">{expert.blurb}</p>}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
        <span>⭐ <span className="tnum">{expert.rating}</span> ({expert.reviews})</span>
        <span>🗓 {expert.avail}</span>
        <span>💬 {expert.response}</span>
        <span>💵 {expert.cost}</span>
      </div>
      <div className="mt-4">
        {engaged
          ? <Pill variant="good">Engaged</Pill>
          : <Button onClick={() => engageExpert(expert, stage)} className="w-full">Engage {expert.name.split(' ')[0]}</Button>}
      </div>
    </div>
  )
}
