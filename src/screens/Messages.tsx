import { useJourney } from '../journey/useJourney'
import { PageHeader } from '../components/Shell'
import { EmptyState } from '../components/EmptyState'
import { Pill } from '../components/Pill'

// Stub messaging surface: a thread per engaged professional (iterative_step1 §1).
export function Messages() {
  const { data, experts } = useJourney()
  const engaged = data.handoffs.filter((h) => h.status === 'engaged' || h.status === 'complete')

  if (engaged.length === 0) {
    return (
      <>
        <PageHeader title="Messages" />
        <EmptyState icon="✉" title="No messages yet">
          When you engage a professional, your conversation starts here.
        </EmptyState>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Messages" subtitle="Your conversations with the professionals on your file." />
      <div className="space-y-3">
        {engaged.map((h) => {
          const e = experts.find((x) => x.id === h.expert_id)
          const name = e?.name ?? h.professional_role
          return (
            <div key={h.id} className="card p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-ink font-semibold text-white">
                    {name.charAt(0)}
                  </div>
                  <div>
                    <div className="font-semibold text-ink">{name}</div>
                    <div className="text-xs text-ink-soft">{e?.firm} · {h.professional_role.replace('_', ' ')}</div>
                  </div>
                </div>
                <Pill variant="good">Engaged</Pill>
              </div>
              <div className="mt-3 rounded-xl bg-paper p-3 text-sm text-ink-soft">
                Hi, thanks for connecting. I have your readiness file and will follow up with next steps shortly.
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
