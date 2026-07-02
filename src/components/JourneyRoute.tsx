import { useNavigate } from 'react-router-dom'
import { useJourney } from '../journey/useJourney'
import { MILESTONES } from '../journey/milestones'
import type { StageStatus } from '../lib/types'

// The transaction track as a route, not a progress bar (north-star journey strip).
// A dark navy card with a dashed coastline path and six stops. Reflects real
// milestone status in transaction mode; shows an honest preview while browsing.

const HINT: Record<string, string> = {
  selected: 'start here', get_ready: 'readiness', offer: 'agent',
  contract: 'title', close: 'attorney', deed: 'recorded',
}

export function JourneyRoute({ compact = false }: { compact?: boolean }) {
  const { mode, milestoneStatus } = useJourney()
  const nav = useNavigate()

  const statusFor = (key: string, i: number): StageStatus => {
    if (mode === 'transaction') return milestoneStatus(key as never)
    return i === 0 ? 'active' : 'locked'  // browsing preview: "select a home" is next
  }

  return (
    <div className={`relative overflow-hidden rounded-3xl bg-ink text-white ${compact ? 'px-6 py-5' : 'px-8 py-11 sm:px-12'}`}>
      {!compact && (
        <div className="relative z-10 mb-8">
          <div className="mb-2 text-[12.5px] font-bold uppercase tracking-[0.12em] text-teal">
            {mode === 'transaction' ? 'Your progress' : 'After you choose a home'}
          </div>
          <h2 className="font-display text-[30px] text-white">Your path to the keys</h2>
          <p className="mt-1.5 max-w-xl text-[15px] text-white/70">
            Browse freely. The moment you pick a property, we map every step to the deed and connect
            you to the right licensed professional at each one.
          </p>
        </div>
      )}

      <div className="relative flex flex-wrap items-start justify-between gap-y-5">
        {/* dashed coastline line behind the stops (hidden on small screens) */}
        <svg className="pointer-events-none absolute left-0 right-0 top-3 hidden h-10 w-full sm:block"
          viewBox="0 0 1000 40" preserveAspectRatio="none" fill="none">
          <path d="M40,20 C160,-14 240,54 360,20 C480,-14 560,54 680,20 C800,-14 880,54 960,20"
            stroke="rgba(255,255,255,.25)" strokeWidth="2" strokeDasharray="2 8" strokeLinecap="round" />
        </svg>

        {MILESTONES.map((m, i) => {
          const st = statusFor(m.key, i)
          const dotBase = compact ? 'h-8 w-8 text-xs' : 'h-[34px] w-[34px] text-[13px]'
          const dotCls =
            st === 'complete' ? 'bg-teal border-teal text-ink'
            : st === 'active' ? 'bg-white border-white text-ink shadow-[0_0_0_5px_rgba(18,179,166,0.28)]'
            : 'bg-ink-2 border-white/30 text-white/80'
          const sub = st === 'complete' ? 'done' : st === 'active' ? 'in progress' : HINT[m.key]
          return (
            <button key={m.key} onClick={() => nav(m.route)}
              className="relative z-10 flex flex-1 basis-1/3 flex-col items-center text-center sm:basis-0">
              <span className={`mb-2.5 grid place-items-center rounded-full border-2 font-bold ${dotBase} ${dotCls}`}>
                {st === 'complete' ? '✓' : i + 1}
              </span>
              <span className={`text-[13.5px] font-semibold ${st === 'locked' ? 'text-white/55' : 'text-white'}`}>{m.label}</span>
              {!compact && <span className="mt-0.5 text-[11.5px] text-white/50">{sub}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
