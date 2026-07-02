import { useNavigate } from 'react-router-dom'
import { useJourney } from '../journey/useJourney'
import { PageHeader } from '../components/Shell'
import { EmptyState } from '../components/EmptyState'
import { Button } from '../components/Button'
import { Pill } from '../components/Pill'
import { CHECKLISTS } from '../journey/requirements'

// Terminal milestone. Title deed recorded. Calm, not a game reward.
export function Deed() {
  const { data, setChecklistItem, milestoneStatus, mode } = useJourney()
  const nav = useNavigate()

  if (mode !== 'transaction') {
    return (
      <>
        <PageHeader title="Deed recorded" />
        <EmptyState icon="🏛️" title="Select a home to begin your journey"
          action={<Button onClick={() => nav('/')}>Browse homes</Button>} />
      </>
    )
  }

  const locked = milestoneStatus('deed') === 'locked'
  const recorded = data.journey?.stage_data?.deed?.recorded === true
  const item = CHECKLISTS.deed![0]

  if (locked) {
    return (
      <>
        <PageHeader title="Deed recorded" />
        <div className="card p-8 text-center">
          <div className="text-4xl">🔒</div>
          <h3 className="mt-3 font-display text-[22px] font-normal text-ink">Almost there</h3>
          <p className="mt-1 text-sm text-ink-soft">Complete the closing checklist to reach the final step.</p>
          <div className="mt-4"><Button variant="ghost" onClick={() => nav('/close')}>Go to closing</Button></div>
        </div>
      </>
    )
  }

  if (!recorded) {
    return (
      <>
        <PageHeader title="Record the deed" subtitle="The final step, recorded with the Clerk of Court." />
        <div className="card p-8 text-center">
          <div className="text-4xl">🏛️</div>
          <h3 className="mt-3 font-display text-[22px] font-normal text-ink">Ready to record</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">
            Your closing attorney records the deed. This is the moment ownership transfers.
          </p>
          <div className="mt-5"><Button onClick={() => setChecklistItem('deed', item.id, true)}>Mark deed recorded</Button></div>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Title deed recorded" />
      <div className="card p-10 text-center fade-rise">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal text-3xl text-white">✓</div>
        <h2 className="mt-4 font-display text-[30px] font-normal text-ink">Title deed recorded</h2>
        <p className="mx-auto mt-2 max-w-lg text-ink-soft">
          Congratulations. The journey is complete. You moved from browsing to a recorded deed with the
          right licensed professional at every regulated moment.
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <Pill variant="teal">Journey complete</Pill>
        </div>
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="ghost" onClick={() => nav('/vault')}>View your report</Button>
          <Button onClick={() => nav('/')}>Back to homes</Button>
        </div>
      </div>
    </>
  )
}
