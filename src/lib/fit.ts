// Fit score: the profile doing real work on the property-first surface
// (iterative_step1 §9). Deterministic function over profile + property.
// Returns null when there is no usable profile, so cards degrade gracefully
// (no Fit chip, a "complete your profile" affordance instead).
import type { Profile } from './types'
import type { Listing } from './listings'

export interface FitBreakdown {
  score: number
  reasons: string[]   // short, profile-driven, framed as factors
}

export function computeFit(profile: Profile | null, l: Listing): FitBreakdown | null {
  if (!profile || !profile.annual_income) return null

  let score = 62
  const reasons: string[] = []

  // Affordability: a rough gross multiple, not a verdict.
  const affordable = profile.annual_income * 4.5
  const ratio = affordable / l.price
  if (ratio >= 1.3) { score += 22; reasons.push('Comfortably within your stated budget range.') }
  else if (ratio >= 1.0) { score += 15; reasons.push('Within your stated budget range.') }
  else if (ratio >= 0.8) { score += 4; reasons.push('Near the top of your stated budget.') }
  else { score -= 14; reasons.push('Above your stated budget range.') }

  // Flood exposure (live FEMA signal).
  const zone = l.flood_zone.toUpperCase()
  if (zone.startsWith('V')) { score -= 10; reasons.push(`Flood zone ${zone}: highest coastal risk, insurance required.`) }
  else if (zone.startsWith('A')) { score += 0; reasons.push(`Flood zone ${zone}: insurance required, premiums vary with elevation.`) }
  else { score += 10; reasons.push(`Flood zone ${zone}: lower flood risk.`) }

  // HOA weight relative to price.
  const hoaLoad = (l.hoa * 12) / l.price
  if (hoaLoad < 0.02) { score += 6 }
  else if (hoaLoad > 0.03) { score -= 4; reasons.push('HOA dues run high for this price point.') }

  // Use type and household nudges.
  if (profile.use_type === 'primary' && l.beds >= 2 && (profile.household ?? '') === 'Family with children') {
    score += 4; reasons.push('Two or more bedrooms suit your household.')
  }
  if (profile.use_type === 'investment' && l.area === 'Brickell') {
    score += 4; reasons.push('Brickell is a strong rental market for investors.')
  }

  score = Math.max(41, Math.min(98, Math.round(score)))
  return { score, reasons: reasons.slice(0, 3) }
}

export function fitTone(score: number): 'high' | 'mid' | 'low' {
  if (score >= 82) return 'high'
  if (score >= 68) return 'mid'
  return 'low'
}
