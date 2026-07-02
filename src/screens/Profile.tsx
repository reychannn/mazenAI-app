import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useJourney } from '../journey/useJourney'
import { PageHeader } from '../components/Shell'
import { Button } from '../components/Button'
import { Pill } from '../components/Pill'
import { PROFILE_SECTIONS } from '../journey/requirements'
import { computeComplexity, complexityBand } from '../lib/analysis'
import type { Profile as ProfileT } from '../lib/types'

type Form = Partial<ProfileT>

const DEMO: Form = {
  full_name: 'Daniel Reyes', dob: '1990-05-14', citizenship: 'Mexico',
  us_status: 'H-1B', annual_income: 120000, credit_band: 'good',
  household: 'Single', co_buyer: '', goal: 'Buy a primary home',
  use_type: 'primary', move_timeline: '3–6 months',
}

const SECTION_FIELDS: Record<string, (keyof ProfileT)[]> = {
  identity: ['full_name', 'citizenship'],
  residency: ['us_status'],
  income: ['annual_income', 'credit_band'],
  family: ['household'],
  goals: ['goal', 'use_type'],
  timeline: ['move_timeline'],
}

function computeSectionsDone(f: Form): Record<string, boolean> {
  const out: Record<string, boolean> = {}
  for (const s of PROFILE_SECTIONS) {
    out[s] = SECTION_FIELDS[s].every((k) => {
      const v = f[k]
      return v !== null && v !== undefined && String(v).trim() !== ''
    })
  }
  return out
}

export function Profile() {
  const { data, saveProfile } = useJourney()
  const nav = useNavigate()
  const [f, setF] = useState<Form>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (data.profile) {
      const { user_id, complexity_score, sections_done, ...rest } = data.profile
      void user_id; void complexity_score; void sections_done
      setF(rest)
    }
  }, [data.profile])

  const sectionsDone = useMemo(() => computeSectionsDone(f), [f])
  const allDone = PROFILE_SECTIONS.every((s) => sectionsDone[s])
  const complexity = computeComplexity(f)
  const set = (k: keyof ProfileT, v: string | number) => setF((p) => ({ ...p, [k]: v }))

  const save = async () => {
    setSaving(true)
    await saveProfile(f, sectionsDone)
    setSaving(false)
    nav('/')
  }

  return (
    <>
      <PageHeader
        title="Your profile"
        subtitle="Optional, but it powers your Fit score on every home. Answered once, applied everywhere."
        right={<Button variant="ghost" onClick={() => setF(DEMO)}>Use demo persona</Button>}
      />

      <div className="card mb-5 flex items-center justify-between p-5">
        <div>
          <div className="text-xs uppercase tracking-wide text-ink-faint">Persona read (derived)</div>
          <div className="mt-1 font-display text-lg font-bold text-ink">{complexityBand(complexity)}</div>
          <p className="text-sm text-ink-soft">Complexity shapes which programs and professionals your journey routes to.</p>
        </div>
        <div className="text-right">
          <div className="tnum text-3xl font-bold text-teal-600">{complexity}</div>
          <div className="text-xs text-ink-faint">/ 100</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Section title="Identity" done={sectionsDone.identity}>
          <Field label="Full name"><input className={inputCls} value={f.full_name ?? ''} onChange={(e) => set('full_name', e.target.value)} /></Field>
          <Field label="Date of birth"><input type="date" className={inputCls} value={f.dob ?? ''} onChange={(e) => set('dob', e.target.value)} /></Field>
          <Field label="Citizenship"><input className={inputCls} placeholder="e.g. Mexico" value={f.citizenship ?? ''} onChange={(e) => set('citizenship', e.target.value)} /></Field>
        </Section>

        <Section title="Residency and status" done={sectionsDone.residency}>
          <Field label="US status">
            <select className={inputCls} value={f.us_status ?? ''} onChange={(e) => set('us_status', e.target.value)}>
              <option value="">Select</option>
              {['citizen', 'permanent_resident', 'H-1B', 'L-1', 'O-1', 'E-2', 'ITIN', 'foreign_national', 'DACA'].map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
          <p className="text-xs text-ink-faint">Foreign-national and visa paths are surfaced. A lender confirms eligibility.</p>
        </Section>

        <Section title="Income and credit" done={sectionsDone.income}>
          <Field label="Annual income (USD)"><input type="number" className={inputCls} value={f.annual_income ?? ''} onChange={(e) => set('annual_income', Number(e.target.value))} /></Field>
          <Field label="Credit band">
            <select className={inputCls} value={f.credit_band ?? ''} onChange={(e) => set('credit_band', e.target.value)}>
              <option value="">Select</option>
              {['excellent', 'good', 'fair', 'thin/none'].map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
        </Section>

        <Section title="Family" done={sectionsDone.family}>
          <Field label="Household">
            <select className={inputCls} value={f.household ?? ''} onChange={(e) => set('household', e.target.value)}>
              <option value="">Select</option>
              {['Single', 'Couple', 'Family with children'].map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Co-buyer (optional)"><input className={inputCls} value={f.co_buyer ?? ''} onChange={(e) => set('co_buyer', e.target.value)} /></Field>
        </Section>

        <Section title="Goals" done={sectionsDone.goals}>
          <Field label="Goal"><input className={inputCls} placeholder="e.g. Buy a primary home" value={f.goal ?? ''} onChange={(e) => set('goal', e.target.value)} /></Field>
          <Field label="Use type">
            <select className={inputCls} value={f.use_type ?? ''} onChange={(e) => set('use_type', e.target.value)}>
              <option value="">Select</option>
              {['primary', 'second_home', 'investment'].map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
        </Section>

        <Section title="Timeline" done={sectionsDone.timeline}>
          <Field label="Move timeline">
            <select className={inputCls} value={f.move_timeline ?? ''} onChange={(e) => set('move_timeline', e.target.value)}>
              <option value="">Select</option>
              {['ASAP', '3–6 months', '6–12 months', 'Just exploring'].map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
        </Section>
      </div>

      <div className="sticky bottom-24 mt-6 flex items-center justify-between rounded-2xl bg-surface p-4 shadow-card">
        <div className="text-sm text-ink-soft">
          <span className="tnum">{PROFILE_SECTIONS.filter((s) => sectionsDone[s]).length}</span> of <span className="tnum">{PROFILE_SECTIONS.length}</span> sections complete
          {allDone && <span className="ml-2 font-semibold text-teal-600">Fit scores are on.</span>}
        </div>
        <Button onClick={save} disabled={saving}>{saving ? 'Saving' : 'Save profile'}</Button>
      </div>
    </>
  )
}

const inputCls = 'w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-teal'

function Section({ title, done, children }: { title: string; done: boolean; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-semibold text-ink">{title}</h3>
        {done ? <Pill variant="good">Complete</Pill> : <Pill variant="neutral">Finish</Pill>}
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-ink-soft">{label}</span>
      {children}
    </label>
  )
}
