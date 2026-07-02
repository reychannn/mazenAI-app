import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useJourney } from '../journey/useJourney'
import { PageHeader } from '../components/Shell'
import { EmptyState } from '../components/EmptyState'
import { Button } from '../components/Button'
import { Pill } from '../components/Pill'
import { money } from '../lib/api'
import { complexityBand } from '../lib/analysis'
import type { DocumentRow, Service, Expert } from '../lib/types'

// Vault: uploaded documents + the readiness report artifact (iterative_step1 §8).
export function Vault() {
  const { data, experts } = useJourney()
  const nav = useNavigate()
  const [docs, setDocs] = useState<DocumentRow[]>([])
  const [services, setServices] = useState<Service[]>([])

  useEffect(() => {
    if (!data.journey) return
    supabase.from('documents').select('*').eq('journey_id', data.journey.id)
      .then(({ data }) => setDocs((data as DocumentRow[]) ?? []))
    supabase.from('services').select('*').order('sort')
      .then(({ data }) => setServices((data as Service[]) ?? []))
  }, [data.journey])

  const report = data.journey?.report_generated
  const engaged = data.handoffs.filter((h) => h.status === 'engaged' || h.status === 'complete')
  const expertName = (id: string | null): Expert | undefined => experts.find((e) => e.id === id)
  const professionalCost = services.filter((s) => !s.free).reduce((a, s) => a + (s.price ?? 0), 0)

  return (
    <>
      <PageHeader title="Vault" subtitle="Your documents and readiness report, in one place." />

      {/* Documents */}
      <h3 className="mb-2 font-display text-lg font-semibold text-ink">Documents</h3>
      {docs.length === 0 ? (
        <EmptyState icon="⛁" title="Nothing saved yet">
          Documents you upload while closing your gaps will live here.
        </EmptyState>
      ) : (
        <div className="space-y-2">
          {docs.map((d) => (
            <div key={d.id} className="card flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <span className="text-lg">📄</span>
                <div>
                  <div className="text-sm font-medium text-ink">{d.filename ?? d.storage_path.split('/').pop()}</div>
                  <div className="text-xs text-ink-faint">{d.kind ?? 'document'}</div>
                </div>
              </div>
              <Pill variant="good">{d.status}</Pill>
            </div>
          ))}
        </div>
      )}

      {/* Readiness report */}
      <h3 className="mb-2 mt-8 font-display text-lg font-semibold text-ink">Readiness report</h3>
      {!report ? (
        <EmptyState icon="📄" title="No report yet"
          action={<Button onClick={() => nav('/ready')}>Go to Get ready</Button>}>
          Generate your readiness report from the Get ready step. It assembles your file and the
          professionals you engaged.
        </EmptyState>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="card p-5">
              <h4 className="mb-3 font-semibold text-ink">Buyer</h4>
              <dl className="space-y-1 text-sm">
                <Row k="Name" v={data.profile?.full_name} />
                <Row k="Status" v={data.profile?.us_status} />
                <Row k="Income" v={data.profile?.annual_income ? money(data.profile.annual_income) : undefined} />
                <Row k="Complexity" v={data.profile?.complexity_score != null ? `${complexityBand(data.profile.complexity_score)} (${data.profile.complexity_score})` : undefined} />
              </dl>
            </div>
            <div className="card p-5">
              <h4 className="mb-3 font-semibold text-ink">Property</h4>
              <dl className="space-y-1 text-sm">
                <Row k="Address" v={data.property?.address} />
                <Row k="Flood zone" v={data.property?.flood_zone} />
                <Row k="HOA" v={data.property?.hoa ? `${money(data.property.hoa)}/mo est.` : undefined} />
                <Row k="Financing" v={data.journey?.financing_pathway} />
              </dl>
            </div>
          </div>

          <div className="card p-5">
            <h4 className="mb-1 font-semibold text-ink">Cost transparency (illustrative)</h4>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(['data', 'professional', 'platform'] as const).map((bucket) => (
                <div key={bucket} className="rounded-xl bg-paper p-3">
                  <div className="text-xs uppercase tracking-wide text-ink-faint">{bucket}</div>
                  {services.filter((s) => s.bucket === bucket).map((s) => (
                    <div key={s.id} className="mt-1 flex justify-between text-sm">
                      <span className="text-ink-soft">{s.title}</span>
                      <span className="tnum font-medium text-ink">{s.free ? 'Free' : money(s.price)}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-ink-faint">Estimated professional services total about <span className="tnum">{money(professionalCost)}</span>. Each provider sets actual costs.</p>
          </div>

          <div className="card border-l-4 border-l-teal p-5">
            <h4 className="mb-1 font-semibold text-ink">Professionals connected</h4>
            <p className="mb-3 text-sm text-ink-soft">We assembled your file and routed each regulated step to the right licensed professional.</p>
            {engaged.length === 0 ? (
              <p className="text-sm text-ink-faint">No professionals engaged yet.</p>
            ) : (
              <ul className="space-y-2">
                {engaged.map((h) => (
                  <li key={h.id} className="flex items-center justify-between rounded-xl bg-paper p-3 text-sm">
                    <span><span className="font-semibold text-ink">{expertName(h.expert_id)?.name ?? h.professional_role}</span> <span className="text-ink-soft">· {h.professional_role.replace('_', ' ')}</span></span>
                    <Pill variant="good">{h.status}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function Row({ k, v }: { k: string; v?: string | null }) {
  return (
    <div className="flex justify-between border-b border-line py-1 last:border-0">
      <dt className="text-ink-faint">{k}</dt>
      <dd className="font-medium text-ink">{v ?? '·'}</dd>
    </div>
  )
}
