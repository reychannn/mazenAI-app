// Property lookup now lives on the Python agent backend (Census -> FEMA -> Miami-Dade PA),
// not a Supabase edge function. Re-exported here so existing call sites keep importing
// `lookupProperty` from './api' unchanged.
export { lookupProperty } from './agentApi'

export function money(n: number | null | undefined): string {
  if (n == null) return '·'
  return '$' + n.toLocaleString('en-US')
}
