// ============================================================================
// Deterministic analysis engine (the "AI" moment is a complete stub, per the
// approved plan (NO Claude call)). Rules over profile + property produce three
// factor buckets and a set of gaps. Framed as FACTORS, not verdicts: never
// "you qualify". Always "a lender will assess", "review with an attorney".
// ============================================================================
import type { Profile, PropertyRow, Severity, ProfessionalRole } from './types'

export type Bucket = 'possible' | 'attention' | 'missing'

export interface Factor {
  bucket: Bucket
  title: string
  detail: string
  handoffRole?: ProfessionalRole
}

export interface GapSeed {
  template_key: string
  title: string
  detail: string
  next_step: string
  severity: Severity
  category: string
}

export interface AnalysisResult {
  factors: Factor[]
  gaps: GapSeed[]
  summary: string
}

// ---- Persona / complexity read (derived; stored on profiles) ----------------
export function computeComplexity(p: Partial<Profile>): number {
  let score = 10
  const status = (p.us_status ?? '').toLowerCase()
  if (/h-?1b|visa|l-?1|o-?1|e-?2/.test(status)) score += 30
  else if (/itin|foreign|non-?resident/.test(status)) score += 40
  else if (/daca|tps/.test(status)) score += 35
  if ((p.credit_band ?? '').toLowerCase().includes('thin') || (p.credit_band ?? '').toLowerCase().includes('none')) score += 20
  if ((p.credit_band ?? '').toLowerCase() === 'fair') score += 10
  if ((p.use_type ?? '') === 'investment') score += 15
  if ((p.co_buyer ?? '').trim()) score += 5
  if ((p.citizenship ?? '') && !/united states|usa|u\.s\./i.test(p.citizenship ?? '')) score += 10
  return Math.min(100, score)
}

export function complexityBand(score: number): string {
  if (score >= 70) return 'High complexity'
  if (score >= 45) return 'Moderate complexity'
  if (score >= 25) return 'Some complexity'
  return 'Standard'
}

// ---- The rules --------------------------------------------------------------
export function generateAnalysis(p: Profile, prop: PropertyRow): AnalysisResult {
  const factors: Factor[] = []
  const gaps: GapSeed[] = []
  const status = (p.us_status ?? '').toLowerCase()
  const foreignNational = /itin|foreign|non-?resident/.test(status)
  const visaHolder = /h-?1b|visa|l-?1|o-?1|e-?2/.test(status)
  const thinCredit = /thin|none/.test((p.credit_band ?? '').toLowerCase())

  // --- Financing factors (a lender will confirm) ---
  if (visaHolder || foreignNational) {
    factors.push({
      bucket: 'attention',
      title: 'Visa / foreign-national financing path',
      detail:
        'Your residency status affects which loan programs apply. Foreign-national and non-QM ' +
        'pathways exist. A lender will confirm eligibility and terms.',
      handoffRole: 'lender',
    })
    gaps.push({
      template_key: 'proof_of_status',
      title: 'Proof of immigration / residency status',
      detail: 'Lenders verify status for foreign-national and visa-holder programs.',
      next_step: 'Upload your visa, EAD, or passport page.',
      severity: 'blocking',
      category: 'financing',
    })
  } else {
    factors.push({
      bucket: 'possible',
      title: 'Standard financing paths available',
      detail: 'Conventional, FHA and VA paths may apply. A lender will confirm which fit your profile.',
      handoffRole: 'lender',
    })
  }

  if (thinCredit) {
    factors.push({
      bucket: 'attention',
      title: 'Credit profile a lender will assess',
      detail:
        'A thin or non-traditional credit file can still qualify via ITIN or bank-statement ' +
        'programs. A lender will assess your credit band.',
      handoffRole: 'lender',
    })
  } else {
    factors.push({
      bucket: 'possible',
      title: 'Credit band a lender will assess',
      detail: 'Your stated credit band is within range for common programs, subject to lender review.',
      handoffRole: 'lender',
    })
  }

  // Income / affordability factor (never a verdict)
  factors.push({
    bucket: 'attention',
    title: 'True all-in Florida cost to review',
    detail:
      'Florida monthly cost includes taxes, HOA, and elevated insurance, not just principal & ' +
      'interest. Review the full estimate with a lender before making an offer.',
    handoffRole: 'lender',
  })
  gaps.push({
    template_key: 'preapproval',
    title: 'Lender pre-approval letter',
    detail: 'Confirms your program and price range for an offer.',
    next_step: 'Engage a lender, then upload your pre-approval.',
    severity: 'blocking',
    category: 'financing',
  })

  // --- Property / insurance factors ---
  const zone = (prop.flood_zone ?? '').toUpperCase()
  const inSFHA = prop.flood_sfha === true || /^A|^V/.test(zone)
  if (inSFHA) {
    factors.push({
      bucket: 'attention',
      title: `Flood zone ${zone || 'AE'}: insurance required`,
      detail:
        'This parcel is in a FEMA Special Flood Hazard Area. Lenders require flood insurance; ' +
        'premiums vary with elevation. An insurance broker will quote it.',
      handoffRole: 'insurance',
    })
    gaps.push({
      template_key: 'flood_quote',
      title: 'Flood insurance quote',
      detail: `FEMA zone ${zone || 'AE'} requires flood coverage for financing.`,
      next_step: 'Engage an insurance broker and upload the quote.',
      severity: 'blocking',
      category: 'insurance',
    })
  } else {
    factors.push({
      bucket: 'possible',
      title: `Flood zone ${zone || 'X'}: lower flood risk`,
      detail: 'Outside the high-risk flood area. Flood insurance may be optional; an insurer can confirm.',
      handoffRole: 'insurance',
    })
  }

  // Condo-specific (SB 4-D milestone / reserves), a Florida reality
  if ((prop.type ?? '').toLowerCase().includes('condo')) {
    factors.push({
      bucket: 'attention',
      title: 'Condo milestone inspection & reserves',
      detail:
        'Florida condos of 3+ stories face milestone-inspection and structural-reserve rules ' +
        '(SB 4-D). Special assessments can be significant. An attorney will review the docs.',
      handoffRole: 'attorney',
    })
    gaps.push({
      template_key: 'condo_docs',
      title: 'Condo governance & reserve documents',
      detail: 'Milestone-inspection status and reserve study reveal assessment risk.',
      next_step: 'Upload the condo docs, or check once your attorney has them.',
      severity: 'attention',
      category: 'legal',
    })
    if (prop.hoa) {
      factors.push({
        bucket: 'attention',
        title: `HOA dues ~$${prop.hoa.toLocaleString()}/mo (estimate)`,
        detail: 'HOA dues affect your monthly cost and loan qualification. Confirm the exact figure.',
      })
    }
  }

  // Foreign buyer legal flags (factors, cited to a role, never advice)
  if (foreignNational || visaHolder) {
    factors.push({
      bucket: 'attention',
      title: 'Foreign-buyer legal flags to review',
      detail:
        'FIRPTA (on future sale) and Florida SB 264 ownership rules may apply. These are items ' +
        'to review with a licensed attorney, not conclusions.',
      handoffRole: 'attorney',
    })
  }

  // --- Missing essentials common to all ---
  gaps.push({
    template_key: 'proof_of_funds',
    title: 'Proof of funds for down payment',
    detail: 'Confirms your cash-to-close for the offer.',
    next_step: 'Upload a recent bank or brokerage statement.',
    severity: 'blocking',
    category: 'financing',
  })

  // Timeline as a "possible"
  if ((p.move_timeline ?? '').length > 0) {
    factors.push({
      bucket: 'possible',
      title: 'Timeline captured',
      detail: `Your target timeline (${p.move_timeline}) shapes scheduling with each professional.`,
    })
  }

  const summary =
    `Based on your profile and this ${prop.type ?? 'property'} in ${prop.area ?? 'Miami-Dade'}, ` +
    `we surfaced ${factors.length} factors and ${gaps.length} items to resolve. ` +
    `Each regulated item routes to a licensed professional. The platform prepares, they decide.`

  return { factors, gaps, summary }
}
