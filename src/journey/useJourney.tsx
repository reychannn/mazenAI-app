import {
  createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode,
} from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/AuthProvider'
import type { JourneyData } from './requirements'
import {
  computeMilestones, type ComputedMilestone, type MilestoneKey, type MilestoneState,
} from './milestones'
import { generateAnalysis, computeComplexity } from '../lib/analysis'
import { lookupProperty } from '../lib/api'
import type { Listing } from '../lib/listings'
import type {
  Journey, Profile, PropertyRow, Gap, Handoff, Expert, StageKey, ProfessionalRole,
} from '../lib/types'

interface JourneyCtx {
  loading: boolean
  data: JourneyData
  experts: Expert[]
  mode: MilestoneState['mode']
  milestones: ComputedMilestone[]
  currentMilestone: MilestoneKey
  milestoneStatus: (k: MilestoneKey) => ComputedMilestone['status']
  refresh: () => Promise<void>
  // mutations
  saveProfile: (patch: Partial<Profile>, sectionsDone: Record<string, boolean>) => Promise<void>
  selectListing: (listing: Listing) => Promise<void>
  runAnalysis: () => Promise<void>
  resolveGap: (gapId: string, via: 'upload' | 'check', documentId?: string) => Promise<void>
  selectFinancing: (pathwayKey: string, expert?: Expert) => Promise<void>
  engageExpert: (expert: Expert, stage: StageKey) => Promise<void>
  generateReport: () => Promise<void>
  setChecklistItem: (stage: StageKey, itemId: string, value: boolean) => Promise<void>
}

const Ctx = createContext<JourneyCtx | null>(null)
const EMPTY: JourneyData = { journey: null, profile: null, property: null, gaps: [], handoffs: [] }

export function JourneyProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const uid = session?.user.id
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<JourneyData>(EMPTY)
  const [experts, setExperts] = useState<Expert[]>([])

  const load = useCallback(async () => {
    if (!uid) { setData(EMPTY); setLoading(false); return }
    setLoading(true)
    const [{ data: journey }, { data: profile }, { data: expertRows }] = await Promise.all([
      supabase.from('journeys').select('*').eq('user_id', uid).maybeSingle(),
      supabase.from('profiles').select('*').eq('user_id', uid).maybeSingle(),
      supabase.from('experts').select('*').order('sort'),
    ])

    let property: PropertyRow | null = null
    if (journey?.property_id) {
      const { data: p } = await supabase.from('properties').select('*').eq('id', journey.property_id).maybeSingle()
      property = p as PropertyRow | null
    }
    const [{ data: gaps }, { data: handoffs }] = journey
      ? await Promise.all([
          supabase.from('gaps').select('*').eq('journey_id', journey.id),
          supabase.from('handoffs').select('*').eq('journey_id', journey.id),
        ])
      : [{ data: [] }, { data: [] }]

    const next: JourneyData = {
      journey: (journey as Journey) ?? null,
      profile: (profile as Profile) ?? null,
      property,
      gaps: (gaps as Gap[]) ?? [],
      handoffs: (handoffs as Handoff[]) ?? [],
    }
    setExperts((expertRows as Expert[]) ?? [])
    setData(next)
    setLoading(false)
    if (next.journey) await reconcile(next)
  }, [uid])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (!loading && uid && !data.journey) {
      const t = setTimeout(() => void load(), 800)
      return () => clearTimeout(t)
    }
  }, [loading, uid, data.journey, load])

  const ms = useMemo(() => computeMilestones(data), [data])
  const milestoneStatus = useCallback(
    (k: MilestoneKey) => ms.milestones.find((m) => m.key === k)?.status ?? 'locked',
    [ms],
  )

  // ---- mutations -----------------------------------------------------------
  const saveProfile = async (patch: Partial<Profile>, sectionsDone: Record<string, boolean>) => {
    if (!uid) return
    const merged = { ...data.profile, ...patch } as Profile
    await supabase.from('profiles').update({
      ...patch,
      sections_done: { ...(data.profile?.sections_done ?? {}), ...sectionsDone },
      complexity_score: computeComplexity(merged),
      updated_at: new Date().toISOString(),
    }).eq('user_id', uid)
    await load()
  }

  const insertProperty = async (row: Partial<PropertyRow>) => {
    if (!uid || !data.journey) return
    const { data: inserted } = await supabase.from('properties')
      .insert({ ...row, user_id: uid }).select('*').single()
    if (inserted) {
      await supabase.from('journeys').update({
        property_id: inserted.id, current_stage: 'get_ready', updated_at: new Date().toISOString(),
      }).eq('id', data.journey.id)
    }
    await load()
  }

  // The pivot to transaction mode. Refresh with live data, fall back to listing.
  const selectListing = async (listing: Listing) => {
    let live: Partial<PropertyRow> = {}
    try {
      const r = await lookupProperty(`${listing.address}, ${listing.city}, FL ${listing.zip}`)
      live = {
        folio: r.folio, flood_zone: r.flood_zone, flood_sfha: r.flood_sfha,
        base_flood_elev: r.base_flood_elev, year_built: r.year_built ?? listing.year_built,
        lat: r.lat, lng: r.lng, lookup_json: r as unknown,
      }
    } catch {
      live = { lookup_json: null }
    }
    await insertProperty({
      address: listing.address, unit: null, area: listing.area,
      price: listing.price, beds: listing.beds, baths: listing.baths, sqft: listing.sqft,
      type: listing.type, hoa: listing.hoa,
      year_built: listing.year_built, lat: listing.lat, lng: listing.lng,
      flood_zone: listing.flood_zone, flood_sfha: listing.flood_sfha, base_flood_elev: listing.base_flood_elev,
      source: 'live',
      ...live,
    })
  }

  const runAnalysis = async () => {
    if (!data.journey || !data.profile || !data.property) return
    if (!data.journey.analysis_generated) {
      const { gaps } = generateAnalysis(data.profile, data.property)
      const rows = gaps.map((g) => ({ ...g, journey_id: data.journey!.id, user_id: uid }))
      if (rows.length) await supabase.from('gaps').insert(rows)
    }
    await supabase.from('journeys').update({ analysis_generated: true, updated_at: new Date().toISOString() })
      .eq('id', data.journey.id)
    await load()
  }

  const resolveGap = async (gapId: string, via: 'upload' | 'check', documentId?: string) => {
    await supabase.from('gaps').update({ resolved: true, resolved_via: via, document_id: documentId ?? null })
      .eq('id', gapId)
    await load()
  }

  const selectFinancing = async (pathwayKey: string, expert?: Expert) => {
    if (!data.journey || !uid) return
    await supabase.from('journeys').update({ financing_pathway: pathwayKey, updated_at: new Date().toISOString() })
      .eq('id', data.journey.id)
    await upsertHandoff('financing', 'lender', expert)
    await load()
  }

  const engageExpert = async (expert: Expert, stage: StageKey) => {
    await upsertHandoff(stage, expert.role, expert)
    await load()
  }

  const upsertHandoff = async (stage: StageKey, role: ProfessionalRole, expert?: Expert) => {
    if (!data.journey || !uid) return
    const existing = data.handoffs.find((h) => h.stage_key === stage && h.professional_role === role)
    if (existing) {
      await supabase.from('handoffs').update({ status: 'engaged', expert_id: expert?.id ?? existing.expert_id })
        .eq('id', existing.id)
    } else {
      await supabase.from('handoffs').insert({
        journey_id: data.journey.id, user_id: uid, stage_key: stage,
        professional_role: role, expert_id: expert?.id ?? null, status: 'engaged',
      })
    }
  }

  const generateReport = async () => {
    if (!data.journey) return
    await supabase.from('journeys').update({ report_generated: true, updated_at: new Date().toISOString() })
      .eq('id', data.journey.id)
    await load()
  }

  const setChecklistItem = async (stage: StageKey, itemId: string, value: boolean) => {
    if (!data.journey) return
    const sd = { ...(data.journey.stage_data ?? {}) }
    sd[stage] = { ...(sd[stage] ?? {}), [itemId]: value }
    await supabase.from('journeys').update({ stage_data: sd, updated_at: new Date().toISOString() })
      .eq('id', data.journey.id)
    await load()
  }

  const value: JourneyCtx = {
    loading, data, experts,
    mode: ms.mode, milestones: ms.milestones, currentMilestone: ms.current, milestoneStatus,
    refresh: load,
    saveProfile, selectListing, runAnalysis, resolveGap, selectFinancing, engageExpert,
    generateReport, setChecklistItem,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// Persist milestone gating back to Postgres (durable across refresh/login).
async function reconcile(d: JourneyData) {
  if (!d.journey) return
  const ms = computeMilestones(d)
  const stageRows = ms.milestones.map((m) => ({
    journey_id: d.journey!.id,
    stage_key: m.key,
    status: m.status,
    completed_at: m.status === 'complete' ? new Date().toISOString() : null,
  }))
  await supabase.from('journey_stages').upsert(stageRows, { onConflict: 'journey_id,stage_key' })

  const nextStage = ms.mode === 'browsing' ? 'browsing' : ms.current
  const complete = ms.milestones.filter((m) => m.status === 'complete').length
  const score = Math.round((complete / ms.milestones.length) * 100)
  if (d.journey.current_stage !== nextStage || d.journey.readiness_score !== score) {
    await supabase.from('journeys').update({ current_stage: nextStage, readiness_score: score })
      .eq('id', d.journey.id)
  }
}

export const useJourney = () => {
  const c = useContext(Ctx)
  if (!c) throw new Error('useJourney must be used within JourneyProvider')
  return c
}
