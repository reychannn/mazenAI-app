import type { ReactNode } from 'react'

// Empty states are invitations, not mood (iterative_step1 §10).
export function EmptyState({
  icon, title, children, action,
}: {
  icon?: ReactNode
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="card p-10 text-center fade-rise">
      {icon && <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-2xl">{icon}</div>}
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      {children && <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  )
}
