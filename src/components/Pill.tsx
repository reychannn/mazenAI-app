import type { ReactNode } from 'react'

type Variant = 'neutral' | 'good' | 'attention' | 'blocking' | 'teal' | 'ink' | 'floodwarn' | 'floodok'

const styles: Record<Variant, string> = {
  neutral: 'bg-paper text-ink-soft border border-line',
  good: 'bg-teal-50 text-teal-600',
  attention: 'bg-[#f6ecdd] text-[#9a6320]',
  blocking: 'bg-[#f6e2df] text-[#a1443a]',
  teal: 'bg-teal text-ink',
  ink: 'bg-ink text-white',
  floodwarn: 'bg-[#f6ecdd] text-floodwarn',
  floodok: 'bg-[#e4f2ea] text-floodok',
}

export function Pill({ variant = 'neutral', children }: { variant?: Variant; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${styles[variant]}`}>
      {children}
    </span>
  )
}
