import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useJourney } from '../journey/useJourney'
import { TopNav } from './TopNav'
import { JourneyRoute } from './JourneyRoute'

// One shell. Home is full-bleed (hero handles its own layout); every other route
// is wrapped and, in transaction mode, carries a compact journey route on top.
export function Shell({ children }: { children: ReactNode }) {
  const loc = useLocation()
  const { mode } = useJourney()
  const isHome = loc.pathname === '/'

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <TopNav transparent={isHome} />
      <main className="flex-1">
        {isHome ? (
          children
        ) : (
          <div className="mx-auto max-w-app px-5 py-8">
            {mode === 'transaction' && <div className="mb-8"><JourneyRoute compact /></div>}
            {children}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-app flex-wrap justify-between gap-3 px-5 py-8 text-[13.5px] text-ink-soft">
        <div>PropClose · Miami-Dade demo</div>
        <div className="max-w-lg">
          Decision support, not legal or financial advice. Every regulated step is completed with a licensed professional.
        </div>
      </div>
    </footer>
  )
}

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-[32px] leading-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[15px] text-ink-soft">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}
