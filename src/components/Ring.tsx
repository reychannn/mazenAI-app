interface RingProps {
  score: number
  band?: string
  size?: number
}

// Readiness ring, calm progress indicator.
export function Ring({ score, band, size = 140 }: RingProps) {
  const stroke = 11
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - score / 100)
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke="var(--teal)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22,1,0.36,1)' }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="tnum text-3xl font-semibold text-ink">{score}</span>
        <span className="text-[10px] uppercase tracking-wide text-ink-faint">Readiness</span>
        {band && <span className="mt-0.5 text-xs font-semibold text-teal-600">{band}</span>}
      </div>
    </div>
  )
}
