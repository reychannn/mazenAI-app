import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/AuthProvider'
import type { JourneyData } from './requirements'
import {
  computeMilestones, type ComputedMilestone, type MilestoneKey, type MilestoneState,
} from './milestones'
import { generateAnalysis, computeComplexity } from '../lib/analysis'
import { REUSABLE_DOC_TEMPLATES } from '../lib/documents'
import { lookupProperty } from '../lib/api'
import type { Listing } from '../lib/listings'
import type {
  Journey, Profile, PropertyRow, Gap, Handoff, Expert, StageKey, ProfessionalRole,
} from '../lib/types'

interface JourneyCtx {
  loading: boolean
  data: JourneyData
  experts: Expert[]
  closedProperties: PropertyRow[]
  mode: MilestoneState['mode']
  milestones: ComputedMilestone[]
  currentMilestone: MilestoneKey
  milestoneStatus: (k: MilestoneKey) => ComputedMilestone['status']
  refresh: () => Promise<void>
  // buyer's chosen primary professional per role (persisted locally)
  primaryExperts: Partial<Record<ProfessionalRole, string>>
  setPrimaryExpert: (role: ProfessionalRole, expertId: string) => void
  // mutations
  saveProfile: (patch: Partial<Profile>, sectionsDone: Record<string, boolean>) => Promise<void>
  selectListing: (listing: Listing) => Promise<void>
  runAnalysis: () => Promise<void>
  resolveGap: (gapId: string, via: 'upload' | 'check', documentId?: string) => Promise<void>
  selectFinancing: (pathwayKey: string) => Promise<void>
  engageExpert: (expert: Expert, stage: StageKey, schedule?: { type: 'call' | 'meeting'; when: string }) => Promise<void>
  generateReport: () => Promise<void>
  recordDeed: () => Promise<void>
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
  const [closedProperties, setClosedProperties] = useState<PropertyRow[]>([])

  // `dataRef` is the authoritative, synchronously-updated copy of journey state so
  // rapid mutations (e.g. checking several checklist items quickly) always build on
  // the latest state instead of a stale render closure. `applyLocal` updates the ref
  // first, then triggers the re-render — this is what makes optimistic updates safe.
  const dataRef = useRef<JourneyData>(EMPTY)
  const applyLocal = useCallback((updater: (prev: JourneyData) => JourneyData) => {
    const next = updater(dataRef.current)
    dataRef.current = next
    setData(next)
  }, [])
  const nowIso = () => new Date().toISOString()

  const load = useCallback(async () => {
    if (!uid) { setData(EMPTY); setLoading(false); return }
    setLoading(true)
    const [{ data: journey }, { data: profile }, { data: expertRows }] = await Promise.all([
      supabase.from('journeys').select('*').eq('user_id', uid).maybeSingle(),
      supabase.from('profiles').select('*').eq('user_id', uid).maybeSingle(),
      supabase.from('experts').select('*').order('sort'),
    ])

    // Load every property the user has ever selected: the current one plus any
    // closed (deed recorded) ones the Vault lists.
    let property: PropertyRow | null = null
    {
      const { data: allProps } = await supabase.from('properties').select('*').eq('user_id', uid)
      const props = (allProps as PropertyRow[]) ?? []
      property = journey?.property_id ? props.find((p) => p.id === journey.property_id) ?? null : null
      const closed = props
        .filter((p) => p.deed_recorded)
        .sort((a, b) => (b.closed_at ?? '').localeCompare(a.closed_at ?? ''))
      setClosedProperties(closed)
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
    dataRef.current = next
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

  // Primary professional per role — chosen in the directory, persisted on the
  // journey row (user-level; survives resetting the journey for a new property).
  const primaryExperts = (data.journey?.primary_experts ?? {}) as Partial<Record<ProfessionalRole, string>>
  const setPrimaryExpert = (role: ProfessionalRole, expertId: string) => {
    const next = { ...(dataRef.current.journey?.primary_experts ?? {}), [role]: expertId }
    patchJourney({ primary_experts: next })
  }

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

  // Selecting a property starts a fresh journey: point at the new property and clear
  // every per-property signal (analysis, gaps, financing, report, checklists) so the
  // progress restarts at zero. The previous property row is left intact (and, if its
  // deed was recorded, still shows in the Vault as a closed property).
  const insertProperty = async (row: Partial<PropertyRow>) => {
    if (!uid || !data.journey) return
    const jid = data.journey.id
    const { data: inserted } = await supabase.from('properties')
      .insert({ ...row, user_id: uid }).select('*').single()
    if (inserted) {
      await supabase.from('journeys').update({
        property_id: inserted.id, current_stage: 'get_ready',
        analysis_generated: false, financing_pathway: null, report_generated: false,
        stage_data: {}, readiness_score: 0, updated_at: nowIso(),
      }).eq('id', jid)
      await supabase.from('gaps').delete().eq('journey_id', jid)
      await supabase.from('handoffs').delete().eq('journey_id', jid)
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
      let inserted: Gap[] = []
      if (rows.length) {
        const { data: ins } = await supabase.from('gaps').insert(rows).select('*')
        inserted = (ins as Gap[]) ?? []
      }
      // Reuse buyer-level documents already uploaded for a previous property so the
      // same gap is auto-resolved here instead of asking for a duplicate upload.
      try {
        const { data: docs } = await supabase.from('documents').select('*').eq('user_id', uid)
        const byTemplate = new Map<string, string>()
        for (const d of (docs as { id: string; template_key?: string | null }[]) ?? []) {
          if (d.template_key && !byTemplate.has(d.template_key)) byTemplate.set(d.template_key, d.id)
        }
        for (const g of inserted) {
          if (g.template_key && REUSABLE_DOC_TEMPLATES.has(g.template_key) && byTemplate.has(g.template_key)) {
            await supabase.from('gaps')
              .update({ resolved: true, resolved_via: 'upload', document_id: byTemplate.get(g.template_key) })
              .eq('id', g.id)
          }
        }
      } catch { /* documents.template_key may not exist pre-migration — skip reuse */ }
    }
    await supabase.from('journeys').update({ analysis_generated: true, updated_at: nowIso() })
      .eq('id', data.journey.id)
    await load()
  }

  // Persist milestone gating in the background off the latest local state, without
  // blocking the UI on a full refetch.
  const reconcileBg = () => { const d = dataRef.current; if (d.journey) void reconcile(d) }

  const patchJourney = (fields: Partial<Journey>) => {
    const j = dataRef.current.journey
    if (!j) return
    applyLocal((prev) => (prev.journey ? { ...prev, journey: { ...prev.journey, ...fields } } : prev))
    void supabase.from('journeys').update({ ...fields, updated_at: nowIso() }).eq('id', j.id).then(reconcileBg)
  }

  const resolveGap = async (gapId: string, via: 'upload' | 'check', documentId?: string) => {
    applyLocal((prev) => ({
      ...prev,
      gaps: prev.gaps.map((g) =>
        g.id === gapId ? { ...g, resolved: true, resolved_via: via, document_id: documentId ?? null } : g),
    }))
    void supabase.from('gaps')
      .update({ resolved: true, resolved_via: via, document_id: documentId ?? null })
      .eq('id', gapId)
      .then(reconcileBg)
  }

  // Only records the chosen pathway. Engaging a lender happens through the lender
  // HandoffCard (with the recommend / choose / schedule flow), like every other role.
  const selectFinancing = async (pathwayKey: string) => {
    patchJourney({ financing_pathway: pathwayKey })
  }

  const engageExpert = async (
    expert: Expert, stage: StageKey, schedule?: { type: 'call' | 'meeting'; when: string },
  ) => {
    const role = expert.role
    upsertHandoffLocal(stage, role, expert, schedule)
    void persistHandoff(stage, role, expert, schedule).then(reconcileBg)
  }

  const upsertHandoffLocal = (
    stage: StageKey, role: ProfessionalRole, expert?: Expert,
    schedule?: { type: 'call' | 'meeting'; when: string },
  ) => {
    applyLocal((prev) => {
      const existing = prev.handoffs.find((h) => h.stage_key === stage && h.professional_role === role)
      const patch: Partial<Handoff> = {
        status: 'engaged',
        expert_id: expert?.id ?? existing?.expert_id ?? null,
        scheduled_type: schedule?.type ?? existing?.scheduled_type,
        scheduled_at: schedule?.when ?? existing?.scheduled_at,
      }
      const handoffs = existing
        ? prev.handoffs.map((h) => (h === existing ? { ...h, ...patch } : h))
        : [...prev.handoffs, {
            id: `temp-${stage}-${role}`, journey_id: prev.journey?.id ?? '', user_id: uid ?? '',
            stage_key: stage, professional_role: role, ...patch,
          } as Handoff]
      return { ...prev, handoffs }
    })
  }

  const persistHandoff = async (
    stage: StageKey, role: ProfessionalRole, expert?: Expert,
    schedule?: { type: 'call' | 'meeting'; when: string },
  ) => {
    const j = dataRef.current.journey
    if (!j || !uid) return
    const sched = schedule ? { scheduled_type: schedule.type, scheduled_at: schedule.when } : {}
    const existing = dataRef.current.handoffs.find(
      (h) => h.stage_key === stage && h.professional_role === role && !String(h.id).startsWith('temp-'),
    )
    if (existing) {
      await supabase.from('handoffs')
        .update({ status: 'engaged', expert_id: expert?.id ?? existing.expert_id, ...sched })
        .eq('id', existing.id)
    } else {
      await supabase.from('handoffs').insert({
        journey_id: j.id, user_id: uid, stage_key: stage,
        professional_role: role, expert_id: expert?.id ?? null, status: 'engaged', ...sched,
      })
    }
  }

  const generateReport = async () => {
    patchJourney({ report_generated: true })
  }

  // Record the deed: complete the final checklist item and archive the property as
  // closed so it shows in the Vault while the next journey can start fresh.
  const recordDeed = async () => {
    const j = dataRef.current.journey
    if (!j) return
    const sd = { ...(j.stage_data ?? {}) }
    sd.deed = { ...(sd.deed ?? {}), recorded: true }
    patchJourney({ stage_data: sd })
    if (j.property_id) {
      const closedAt = nowIso()
      applyLocal((prev) => (prev.property && prev.property.id === j.property_id
        ? { ...prev, property: { ...prev.property, deed_recorded: true, closed_at: closedAt } }
        : prev))
      const cur = dataRef.current.property
      if (cur) setClosedProperties((prev) => (prev.some((p) => p.id === cur.id) ? prev : [cur, ...prev]))
      void supabase.from('properties').update({ deed_recorded: true, closed_at: closedAt }).eq('id', j.property_id)
    }
  }

  const setChecklistItem = async (stage: StageKey, itemId: string, value: boolean) => {
    const j = dataRef.current.journey
    if (!j) return
    const sd = { ...(j.stage_data ?? {}) }
    sd[stage] = { ...(sd[stage] ?? {}), [itemId]: value }
    patchJourney({ stage_data: sd })
  }

  const value: JourneyCtx = {
    loading, data, experts, closedProperties,
    mode: ms.mode, milestones: ms.milestones, currentMilestone: ms.current, milestoneStatus,
    refresh: load,
    primaryExperts, setPrimaryExpert,
    saveProfile, selectListing, runAnalysis, resolveGap, selectFinancing, engageExpert,
    generateReport, recordDeed, setChecklistItem,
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
