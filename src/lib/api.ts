import { supabase } from './supabaseClient'
import type { LookupResult } from './types'

// Calls the property-lookup Edge Function (Census -> FEMA -> Miami-Dade PA).
export async function lookupProperty(address: string, unit?: string): Promise<LookupResult> {
  const { data, error } = await supabase.functions.invoke<LookupResult>('property-lookup', {
    body: { address, unit },
  })
  if (error) throw error
  if (!data) throw new Error('No data returned from property-lookup')
  return data
}

export function money(n: number | null | undefined): string {
  if (n == null) return '·'
  return '$' + n.toLocaleString('en-US')
}
