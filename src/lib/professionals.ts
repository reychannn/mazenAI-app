import type { Expert, ProfessionalRole } from './types'

// Display names for each professional role.
export const ROLE_LABEL: Record<ProfessionalRole, string> = {
  agent: 'Real estate agent',
  lender: 'Lender',
  attorney: 'Attorney',
  insurance: 'Insurance broker',
  title: 'Title company',
  inspector: 'Inspector',
  closing_attorney: 'Closing attorney',
}

// Filter chips for the professionals directory (in a sensible browse order).
export const ROLE_FILTERS: { key: ProfessionalRole | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'agent', label: 'Agents' },
  { key: 'lender', label: 'Lenders' },
  { key: 'attorney', label: 'Attorneys' },
  { key: 'insurance', label: 'Insurance' },
  { key: 'title', label: 'Title' },
  { key: 'closing_attorney', label: 'Closing' },
  { key: 'inspector', label: 'Inspectors' },
]

// A stable "recommended" pick for a role. Random-but-deterministic (seeded by the
// role) so it does not flicker between renders. Later this can weigh budget/fit.
export function pickRecommended(experts: Expert[], role: ProfessionalRole): Expert | undefined {
  const pool = experts.filter((e) => e.role === role)
  if (pool.length === 0) return undefined
  let h = 0
  for (const c of role) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return pool[h % pool.length]
}

// The professional to surface for a role: the buyer's chosen primary if set,
// otherwise the recommended pick.
export function resolveProfessional(
  experts: Expert[],
  primary: Partial<Record<ProfessionalRole, string>>,
  role: ProfessionalRole,
): { expert?: Expert; isPrimary: boolean } {
  const pid = primary[role]
  const chosen = pid ? experts.find((e) => e.id === pid && e.role === role) : undefined
  if (chosen) return { expert: chosen, isPrimary: true }
  return { expert: pickRecommended(experts, role), isPrimary: false }
}
