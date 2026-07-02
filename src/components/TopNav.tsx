import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'

// Top navbar matching north-star. Transparent over the hero on Home, solid
// elsewhere. Teal serif "P" mark.
const LINKS = [
  { label: 'Home', route: '/' },
  { label: 'Search', route: '/search' },
  { label: 'Get ready', route: '/ready' },
  { label: 'Messages', route: '/messages' },
  { label: 'Vault', route: '/vault' },
  { label: 'Profile', route: '/profile' },
]

export function TopNav({ transparent }: { transparent: boolean }) {
  const nav = useNavigate()
  const loc = useLocation()
  const { signOut } = useAuth()

  const linkBase = transparent ? 'text-white/85 hover:text-white' : 'text-ink-soft hover:text-ink'
  const activeCls = transparent ? 'text-white' : 'text-ink'

  return (
    <nav className={transparent
      ? 'absolute inset-x-0 top-0 z-20'
      : 'sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur'}>
      <div className="mx-auto flex h-[72px] max-w-app items-center justify-between px-5">
        <button onClick={() => nav('/')} className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-teal font-display text-lg font-semibold text-ink">P</span>
          <span className={`text-[19px] font-extrabold tracking-tight ${transparent ? 'text-white' : 'text-ink'}`}>PropClose</span>
        </button>

        <div className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => {
            const on = l.route === '/' ? loc.pathname === '/' : loc.pathname.startsWith(l.route)
            return (
              <button key={l.route} onClick={() => nav(l.route)}
                className={`text-[15px] font-medium transition-colors ${on ? activeCls : linkBase}`}>
                {l.label}
              </button>
            )
          })}
        </div>

        <button
          onClick={signOut}
          className={`rounded-[10px] px-4 py-2 text-sm font-semibold transition-colors ${
            transparent
              ? 'border border-white/25 bg-white/10 text-white hover:bg-white/20'
              : 'border border-line bg-surface text-ink hover:bg-paper'
          }`}
        >
          Sign out
        </button>
      </div>

      {/* condensed link row on mobile */}
      <div className={`flex gap-4 overflow-x-auto px-5 pb-2 md:hidden ${transparent ? '' : 'border-t border-line'}`}>
        {LINKS.map((l) => {
          const on = l.route === '/' ? loc.pathname === '/' : loc.pathname.startsWith(l.route)
          return (
            <button key={l.route} onClick={() => nav(l.route)}
              className={`whitespace-nowrap text-sm font-medium ${on ? activeCls : linkBase}`}>
              {l.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
