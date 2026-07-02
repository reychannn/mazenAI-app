import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useJourney } from '../journey/useJourney'
import { readinessProgress } from '../journey/milestones'
import { PageHeader } from '../components/Shell'
import { EmptyState } from '../components/EmptyState'
import { Ring } from '../components/Ring'
import { Button } from '../components/Button'
import { Pill } from '../components/Pill'
import { GapRow } from '../components/GapRow'
import { HandoffCard } from '../components/HandoffCard'
import { generateAnalysis } from '../lib/analysis'

interface Pathway { key: string; name: string; fit: string; requires: string[] }
const PATHWAYS: Pathway[] = [
  { key: 'conventional', name: 'Conventional', fit: 'W-2 income, established US credit', requires: ['2 years US credit history', 'Down payment 3–20%', 'Debt-to-income within limits'] },
  { key: 'fha', name: 'FHA', fit: 'First-time buyers, lower down payment', requires: ['Primary residence', 'Down payment from 3.5%', 'Mortgage insurance'] },
  { key: 'foreign_national', name: 'Foreign national', fit: 'Non-resident or visa buyers without US credit', requires: ['Passport and visa', 'Down payment 25–35%', 'Reserves, often DSCR or non-QM'] },
  { key: 'itin', name: 'ITIN', fit: 'Buyers with an ITIN instead of an SSN', requires: ['ITIN documentation', 'Alternative credit references', 'Down payment 10–20%'] },
]

// Milestone 2: Analysis + Gaps + Financing folded into one guided scroll,
// ending in the readiness report (iterative_step1 §8). Experts appear as
// contextual handoff cards, not a separate destination.
export function GetReady() {
  const { data, runAnalysis, selectFinancing, generateReport, experts } = useJourney()
  const nav = useNavigate()

  // Auto-generate the analysis on arrival (fewer interactions).
  useEffect(() => {
    if (data.property && data.profile && !data.journey?.analysis_generated) void runAnalysis()
  }, [data.property, data.profile, data.journey?.analysis_generated, runAnalysis])

  const result = useMemo(
    () => (data.profile && data.property ? generateAnalysis(data.profile, data.property) : null),
    [data.profile, data.property],
  )
  const { score, band } = readinessProgress(data)

  if (!data.property) {
    return (
      <>
        <PageHeader title="Get ready" />
        <EmptyState icon="🧭" title="Select a home to begin"
          action={<Button onClick={() => nav('/')}>Browse homes</Button>}>
          Pick a property and we assemble your readiness: factors, gaps, and financing, in one place.
        </EmptyState>
      </>
    )
  }

  const possible = result?.factors.filter((f) => f.bucket === 'possible') ?? []
  const attention = result?.factors.filter((f) => f.bucket === 'attention') ?? []
  const blocking = data.gaps.filter((g) => g.severity === 'blocking')
  const attentionGaps = data.gaps.filter((g) => g.severity === 'attention')
  const openBlocking = blocking.filter((g) => !g.resolved).length
  const financing = data.journey?.financing_pathway
  const canReport = openBlocking === 0 && Boolean(financing) && data.gaps.length > 0
  const generated = data.journey?.report_generated

  const insurance = experts.find((e) => e.role === 'insurance')
  const needsInsurance = data.gaps.some((g) => g.category === 'insurance')
  const needsAttorney = data.gaps.some((g) => g.category === 'legal')

  return (
    <>
      <PageHeader
        title="Get ready"
        subtitle="Everything a lender, insurer, and attorney will assess, in one place."
        right={data.property && <Pill variant="neutral">{data.property.address}</Pill>}
      />

      {/* readiness ring */}
      <div className="card mb-6 flex items-center gap-6 p-6">
        <Ring score={score} band={band} />
        <div>
          <h2 className="font-display text-[22px] font-normal text-ink">Your readiness</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Resolve blocking gaps and choose a financing pathway, then generate your report.
            The report is saved to your Vault.
          </p>
        </div>
      </div>

      {/* factor buckets */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Bucket title="What is possible" tone="ok" count={possible.length}>
          {possible.map((f, i) => <Factor key={i} title={f.title} detail={f.detail} role={f.handoffRole} />)}
        </Bucket>
        <Bucket title="Needs attention" tone="warn" count={attention.length}>
          {attention.map((f, i) => <Factor key={i} title={f.title} detail={f.detail} role={f.handoffRole} />)}
        </Bucket>
        <Bucket title="Missing" tone="miss" count={blocking.length}>
          {blocking.map((g) => (
            <div key={g.id} className="rounded-lg bg-surface p-2.5 text-sm">
              <span className="font-medium text-ink">{g.title}</span>
              {g.resolved && <span className="ml-1 text-teal-600">✓</span>}
            </div>
          ))}
        </Bucket>
      </div>

      {/* close gaps */}
      <h3 className="mb-2 font-display text-[22px] font-normal text-ink">Close your gaps</h3>
      <div className="space-y-3">
        {[...blocking, ...attentionGaps].map((g) => <GapRow key={g.id} gap={g} />)}
      </div>

      {/* contextual handoffs */}
      {(needsInsurance || needsAttorney) && (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {needsInsurance && insurance && <HandoffCard role="insurance" stage="gaps" />}
          {needsAttorney && <HandoffCard role="attorney" stage="experts" />}
        </div>
      )}

      {/* financing */}
      <h3 className="mb-2 mt-8 font-display text-[22px] font-normal text-ink">Financing pathway</h3>
      <p className="mb-3 text-sm text-ink-soft">Options to review with a lender. The platform does not pick a loan for you.</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {PATHWAYS.map((p) => {
          const sel = financing === p.key
          return (
            <div key={p.key} className={`card p-5 ${sel ? 'border-teal ring-1 ring-teal' : ''}`}>
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-ink">{p.name}</h4>
                {sel && <Pill variant="teal">Selected</Pill>}
              </div>
              <p className="mt-1 text-sm text-ink-soft">{p.fit}</p>
              <ul className="mt-3 space-y-1 text-sm text-ink-soft">
                {p.requires.map((r) => <li key={r} className="flex gap-2"><span className="text-teal">•</span>{r}</li>)}
              </ul>
              <div className="mt-4">
                <Button variant={sel ? 'ghost' : 'primary'} onClick={() => selectFinancing(p.key, experts.find((e) => e.role === 'lender'))}>
                  {sel ? 'Selected, routed to a lender' : 'Review with a lender'}
                </Button>
              </div>
            </div>
          )
        })}
      </div>
      {financing && <div className="mt-4"><HandoffCard role="lender" stage="financing" /></div>}

      {/* generate report */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-5 shadow-card">
        <div className="text-sm text-ink-soft">
          {generated
            ? 'Your readiness report is saved to your Vault.'
            : canReport
              ? 'You have cleared your blocking gaps and chosen a pathway.'
              : `Resolve ${openBlocking} blocking gap${openBlocking === 1 ? '' : 's'}${financing ? '' : ' and choose a financing pathway'} to finish.`}
        </div>
        {generated
          ? <Button onClick={() => nav('/offer')}>Continue to offer →</Button>
          : <Button onClick={generateReport} disabled={!canReport}>Generate readiness report</Button>}
      </div>
    </>
  )
}

function Bucket({ title, tone, count, children }: { title: string; tone: 'ok' | 'warn' | 'miss'; count: number; children: React.ReactNode }) {
  const toneCls = tone === 'ok' ? 'border-[#c9e6d5] bg-[#eef7f1]' : tone === 'warn' ? 'border-[#e7c9a0] bg-[#fdf6ea]' : 'border-[#e6bdb8] bg-[#fbeeec]'
  return (
    <div className={`rounded-2xl border p-4 ${toneCls}`}>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold text-ink">{title}</h3>
        <span className="tnum text-sm text-ink-soft">{count}</span>
      </div>
      <div className="space-y-2">{count === 0 ? <p className="text-sm text-ink-faint">Nothing here.</p> : children}</div>
    </div>
  )
}

function Factor({ title, detail, role }: { title: string; detail: string; role?: string }) {
  return (
    <div className="rounded-lg bg-surface p-3">
      <div className="text-sm font-semibold text-ink">{title}</div>
      <p className="mt-1 text-xs text-ink-soft">{detail}</p>
      {role && <div className="mt-1.5 text-[11px] text-teal-600">⚖ Confirmed with a {role}</div>}
    </div>
  )
}
