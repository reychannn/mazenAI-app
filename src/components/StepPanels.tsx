import { useEffect, useMemo, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useJourney } from '../journey/useJourney'
import { readinessProgress } from '../journey/milestones'
import type { ComputedStep } from '../journey/steps'
import { Ring } from './Ring'
import { Button } from './Button'
import { Pill } from './Pill'
import { GapRow } from './GapRow'
import { HandoffCard } from './HandoffCard'
import { EmptyState } from './EmptyState'
import { ChecklistBody } from './ChecklistStage'
import { DeedBody } from '../app/(app)/deed'
import { generateAnalysis } from '../lib/analysis'
import type { ProfessionalRole, StageStatus } from '../lib/types'
import { card, cardShadow, colors, fonts, radius, spacing, type } from '../theme/tokens'

// One step's content, shown alone under the tracker on the journey screen. Manual
// steps receive `onContinue` (+ `nextLabel`) to advance; auto steps ignore it.
export function StepPanel({
  step, onContinue, nextLabel,
}: { step: ComputedStep; onContinue?: () => void; nextLabel?: string }) {
  switch (step.key) {
    case 'select': return <SelectPanel step={step} />
    case 'readiness': return <ReadinessPanel step={step} onContinue={onContinue} nextLabel={nextLabel} />
    case 'gaps': return <GapsPanel step={step} />
    case 'financing': return <FinancingPanel step={step} />
    case 'report': return <ReportPanel step={step} onContinue={onContinue} />
    case 'offer': return <ChecklistPanel step={step} stage="offer" onContinue={onContinue} nextLabel={nextLabel} />
    case 'contract': return <ChecklistPanel step={step} stage="contract" onContinue={onContinue} nextLabel={nextLabel} />
    case 'close': return <ChecklistPanel step={step} stage="closing" onContinue={onContinue} nextLabel={nextLabel} />
    case 'deed': return <DeedBody />
  }
}

function statusPill(status: StageStatus) {
  if (status === 'complete') return <Pill variant="good">Complete</Pill>
  if (status === 'locked') return <Pill variant="neutral">Locked</Pill>
  return <Pill variant="attention">In progress</Pill>
}

function PanelHeader({ title, subtitle, status }: { title: string; subtitle?: string; status: StageStatus }) {
  return (
    <View style={styles.panelHead}>
      <View style={styles.panelHeadText}>
        <Text style={styles.panelTitle}>{title}</Text>
        {subtitle ? <Text style={styles.panelSub}>{subtitle}</Text> : null}
      </View>
      {statusPill(status)}
    </View>
  )
}

function ContinueBar({ onContinue, nextLabel, enabled, hint }: {
  onContinue?: () => void; nextLabel?: string; enabled: boolean; hint?: string
}) {
  if (!onContinue) return null
  return (
    <View style={styles.continueBar}>
      <Button fullWidth disabled={!enabled} onPress={onContinue}>
        {enabled ? `Continue${nextLabel ? `: ${nextLabel}` : ''} →` : (hint ?? 'Complete this step to continue')}
      </Button>
    </View>
  )
}

// ---- Select property --------------------------------------------------------
function SelectPanel({ step }: { step: ComputedStep }) {
  const { data } = useJourney()
  const router = useRouter()

  if (!data.property) {
    return (
      <View>
        <PanelHeader title="Select a property" status={step.status} />
        <EmptyState
          icon="🏙️"
          title="Choose a property to begin"
          action={<Button onPress={() => router.push('/')}>Browse homes</Button>}
        >
          Pick a home and your journey unlocks: readiness, gaps, financing, offer, and closing.
        </EmptyState>
      </View>
    )
  }

  return (
    <View>
      <PanelHeader title="Your property" status={step.status} />
      <View style={styles.selectCard}>
        <Text style={styles.selectAddress}>{data.property.address}</Text>
        <View style={styles.selectPillRow}><Pill variant="teal">Selected</Pill></View>
        <Text style={styles.selectNote}>This is the home your journey is mapped to.</Text>
        <View style={styles.selectBtn}>
          <Button variant="ghost" onPress={() => router.push('/search')}>Change property</Button>
        </View>
      </View>
    </View>
  )
}

// ---- Readiness (ring + factor buckets) -------------------------------------
function ReadinessPanel({ step, onContinue, nextLabel }: { step: ComputedStep; onContinue?: () => void; nextLabel?: string }) {
  const { data, runAnalysis } = useJourney()
  const { score, band } = readinessProgress(data)

  useEffect(() => {
    if (data.property && data.profile && !data.journey?.analysis_generated) void runAnalysis()
  }, [data.property, data.profile, data.journey?.analysis_generated, runAnalysis])

  const result = useMemo(
    () => (data.profile && data.property ? generateAnalysis(data.profile, data.property) : null),
    [data.profile, data.property],
  )
  const possible = result?.factors.filter((f) => f.bucket === 'possible') ?? []
  const attention = result?.factors.filter((f) => f.bucket === 'attention') ?? []

  return (
    <View>
      <PanelHeader title="Your readiness" status={step.status} />
      <View style={styles.ringCard}>
        <Ring score={score} band={band} />
        <View style={styles.ringText}>
          <Text style={styles.ringTitle}>Everything assessed</Text>
          <Text style={styles.ringBody}>
            What a lender, insurer, and attorney will look at — assembled in one place so nothing
            surprises you later.
          </Text>
        </View>
      </View>

      <FactorList
        title="What is possible"
        tone="ok"
        icon="checkmark-circle"
        empty="We'll surface strengths here as your profile fills in."
        factors={possible}
      />
      <FactorList
        title="Needs attention"
        tone="warn"
        icon="alert-circle"
        empty="Nothing needs attention right now."
        factors={attention}
      />

      <ContinueBar onContinue={onContinue} nextLabel={nextLabel} enabled={step.status === 'complete'} hint="Preparing your readiness…" />
    </View>
  )
}

function FactorList({ title, tone, icon, empty, factors }: {
  title: string; tone: 'ok' | 'warn'; icon: 'checkmark-circle' | 'alert-circle'
  empty: string; factors: { title: string; handoffRole?: string }[]
}) {
  const t = TONES[tone]
  return (
    <View style={[styles.factorList, { borderColor: t.border, backgroundColor: t.bg }]}>
      <View style={styles.factorListHead}>
        <Ionicons name={icon} size={18} color={t.fg} />
        <Text style={[styles.factorListTitle, { color: t.fg }]}>{title}</Text>
        <View style={[styles.factorCount, { backgroundColor: t.fg }]}>
          <Text style={styles.factorCountText}>{factors.length}</Text>
        </View>
      </View>
      {factors.length === 0 ? (
        <Text style={styles.factorEmpty}>{empty}</Text>
      ) : (
        <View style={styles.factorRows}>
          {factors.map((f, i) => (
            <View key={i} style={styles.factorItem}>
              <View style={[styles.factorDot, { backgroundColor: t.fg }]} />
              <View style={styles.factorItemText}>
                <Text style={styles.factorItemTitle}>{f.title}</Text>
                {f.handoffRole ? <Text style={styles.factorItemRole}>Reviewed with a {f.handoffRole}</Text> : null}
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}

// ---- Close gaps (split: you vs a professional) ------------------------------
const GAP_ROLE: Record<string, ProfessionalRole> = { insurance: 'insurance', legal: 'attorney' }

function GapsPanel({ step }: { step: ComputedStep }) {
  const { data } = useJourney()
  const order = (arr: typeof data.gaps) =>
    [...arr].sort((a, b) => (a.severity === 'blocking' ? 0 : 1) - (b.severity === 'blocking' ? 0 : 1))
  const userGaps = order(data.gaps.filter((g) => !g.category || !GAP_ROLE[g.category]))
  const proGaps = order(data.gaps.filter((g) => g.category && GAP_ROLE[g.category]))

  return (
    <View>
      <PanelHeader
        title="Close your gaps"
        subtitle="Resolve what would block financing, then move on."
        status={step.status}
      />
      {data.gaps.length === 0 ? (
        <Text style={styles.emptyNote}>Preparing your gaps…</Text>
      ) : (
        <>
          <SectionLabel icon="cloud-upload-outline" text="You can resolve these" count={userGaps.length} />
          {userGaps.length === 0 ? (
            <Text style={styles.sectionEmpty}>Nothing to upload right now.</Text>
          ) : (
            <View style={styles.gapList}>{userGaps.map((g) => <GapRow key={g.id} gap={g} />)}</View>
          )}

          <View style={styles.gapDivider} />

          <SectionLabel icon="people-outline" text="Needs a licensed professional" count={proGaps.length} />
          {proGaps.length === 0 ? (
            <Text style={styles.sectionEmpty}>No professional bookings needed.</Text>
          ) : (
            <View style={styles.gapList}>
              {proGaps.map((g) => <GapRow key={g.id} gap={g} bookRole={GAP_ROLE[g.category!]} />)}
            </View>
          )}
        </>
      )}
    </View>
  )
}

function SectionLabel({ icon, text, count }: { icon: keyof typeof Ionicons.glyphMap; text: string; count: number }) {
  return (
    <View style={styles.sectionLabel}>
      <Ionicons name={icon} size={16} color={colors.teal600} />
      <Text style={styles.sectionLabelText}>{text}</Text>
      <Text style={styles.sectionLabelCount}>{count}</Text>
    </View>
  )
}

// ---- Financing pathway ------------------------------------------------------
interface Pathway { key: string; name: string; fit: string; requires: string[] }
const PATHWAYS: Pathway[] = [
  { key: 'conventional', name: 'Conventional', fit: 'W-2 income, established US credit', requires: ['2 years US credit history', 'Down payment 3–20%', 'Debt-to-income within limits'] },
  { key: 'fha', name: 'FHA', fit: 'First-time buyers, lower down payment', requires: ['Primary residence', 'Down payment from 3.5%', 'Mortgage insurance'] },
  { key: 'foreign_national', name: 'Foreign national', fit: 'Non-resident or visa buyers without US credit', requires: ['Passport and visa', 'Down payment 25–35%', 'Reserves, often DSCR or non-QM'] },
  { key: 'itin', name: 'ITIN', fit: 'Buyers with an ITIN instead of an SSN', requires: ['ITIN documentation', 'Alternative credit references', 'Down payment 10–20%'] },
]

function FinancingPanel({ step }: { step: ComputedStep }) {
  const { data, selectFinancing } = useJourney()
  const financing = data.journey?.financing_pathway

  return (
    <View>
      <PanelHeader
        title="Choose a financing pathway"
        subtitle="Options to review with a lender. The platform does not pick a loan for you."
        status={step.status}
      />
      <View style={styles.pathways}>
        {PATHWAYS.map((p) => {
          const sel = financing === p.key
          return (
            <View key={p.key} style={[styles.pathwayCard, sel && styles.pathwaySelected]}>
              <View style={styles.pathwayHead}>
                <Text style={styles.pathwayName}>{p.name}</Text>
                {sel ? <Pill variant="teal">Selected</Pill> : null}
              </View>
              <Text style={styles.pathwayFit}>{p.fit}</Text>
              <View style={styles.requires}>
                {p.requires.map((r) => (
                  <View key={r} style={styles.reqRow}>
                    <Text style={styles.bullet}>•</Text>
                    <Text style={styles.reqText}>{r}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.pathwayBtn}>
                <Button
                  variant={sel ? 'ghost' : 'primary'}
                  onPress={() => selectFinancing(p.key)}
                >
                  {sel ? 'Selected' : 'Choose this pathway'}
                </Button>
              </View>
            </View>
          )
        })}
      </View>
      {financing ? <View style={styles.lenderHandoff}><HandoffCard role="lender" stage="financing" /></View> : null}
    </View>
  )
}

// ---- Readiness report (generate -> show -> approve) -------------------------
function ReportPanel({ step, onContinue }: { step: ComputedStep; onContinue?: () => void }) {
  const { data, experts, generateReport } = useJourney()
  const blocking = data.gaps.filter((g) => g.severity === 'blocking')
  const openBlocking = blocking.filter((g) => !g.resolved).length
  const financing = data.journey?.financing_pathway
  const canReport = openBlocking === 0 && Boolean(financing) && data.gaps.length > 0
  const generated = data.journey?.report_generated
  const { score, band } = readinessProgress(data)
  const pathwayName = PATHWAYS.find((p) => p.key === financing)?.name ?? '—'
  const engaged = data.handoffs.filter((h) => h.status === 'engaged' || h.status === 'complete')
  const engagedNames = engaged
    .map((h) => experts.find((e) => e.id === h.expert_id)?.name)
    .filter(Boolean) as string[]

  if (!generated) {
    return (
      <View>
        <PanelHeader title="Generate your readiness report" status={step.status} />
        <View style={styles.reportBar}>
          <Text style={styles.reportText}>
            {canReport
              ? 'You have cleared your blocking gaps and chosen a pathway. Generate your report to review it.'
              : `Resolve ${openBlocking} blocking gap${openBlocking === 1 ? '' : 's'}${financing ? '' : ' and choose a financing pathway'} to finish.`}
          </Text>
          <Button onPress={generateReport} disabled={!canReport}>Generate readiness report</Button>
        </View>
      </View>
    )
  }

  return (
    <View>
      <PanelHeader title="Your readiness report" status={step.status} />
      <View style={styles.reportCard}>
        <View style={styles.reportCardHead}>
          <Text style={styles.reportCardTitle}>Readiness report</Text>
          <Pill variant="teal">{band}</Pill>
        </View>
        <Text style={styles.reportAddress}>{data.property?.address}</Text>
        <View style={styles.reportGrid}>
          <ReportStat label="Readiness" value={`${score}/100`} />
          <ReportStat label="Blocking gaps" value={`${blocking.length - openBlocking}/${blocking.length} cleared`} />
          <ReportStat label="Financing" value={pathwayName} />
          <ReportStat label="Professionals" value={engaged.length ? `${engaged.length} engaged` : 'None yet'} />
        </View>
        {engagedNames.length ? (
          <Text style={styles.reportPros}>Engaged: {engagedNames.join(', ')}</Text>
        ) : null}
        <Text style={styles.reportSaved}>Saved to your Vault.</Text>
      </View>
      <ContinueBar onContinue={onContinue} nextLabel="Make an offer" enabled hint="" />
    </View>
  )
}

function ReportStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.reportStat}>
      <Text style={styles.reportStatLabel}>{label}</Text>
      <Text style={styles.reportStatValue}>{value}</Text>
    </View>
  )
}

// ---- Offer / Contract / Close ----------------------------------------------
function ChecklistPanel({ step, stage, onContinue, nextLabel }: {
  step: ComputedStep; stage: 'offer' | 'contract' | 'closing'; onContinue?: () => void; nextLabel?: string
}) {
  return (
    <View>
      <PanelHeader title={step.label} status={step.status} />
      <ChecklistBody stage={stage} />
      <ContinueBar onContinue={onContinue} nextLabel={nextLabel} enabled={step.status === 'complete'} hint="Complete the checklist to continue" />
    </View>
  )
}

// ---- shared bits ------------------------------------------------------------
const TONES: Record<'ok' | 'warn', { border: string; bg: string; fg: string }> = {
  ok: { border: '#c9e6d5', bg: '#eef7f1', fg: colors.floodGreenText },
  warn: { border: '#e7c9a0', bg: '#fdf6ea', fg: colors.floodAmberText },
}

const styles = StyleSheet.create({
  panelHead: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between',
    gap: spacing.md, marginBottom: spacing.xl,
  },
  panelHeadText: { flex: 1 },
  panelTitle: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: colors.ink, letterSpacing: -0.3 },
  panelSub: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, marginTop: 4 },
  emptyNote: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkFaint },

  continueBar: { marginTop: spacing['2xl'] },

  selectCard: { ...card, padding: spacing.xl },
  selectAddress: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.ink },
  selectPillRow: { flexDirection: 'row', marginTop: spacing.sm },
  selectNote: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, marginTop: spacing.md },
  selectBtn: { marginTop: spacing.lg, alignItems: 'flex-start' },

  ringCard: { ...card, flexDirection: 'row', alignItems: 'center', gap: spacing.xl, padding: spacing.xl, marginBottom: spacing.lg },
  ringText: { flex: 1 },
  ringTitle: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.ink },
  ringBody: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, marginTop: 4 },

  factorList: { borderWidth: 1, borderRadius: radius['2xl'], padding: spacing.lg, marginTop: spacing.md },
  factorListHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  factorListTitle: { flex: 1, fontFamily: fonts.sansBold, fontSize: 15 },
  factorCount: { minWidth: 22, height: 22, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  factorCountText: { fontFamily: fonts.sansBold, fontSize: 12, color: colors.white },
  factorEmpty: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft, marginTop: spacing.sm },
  factorRows: { marginTop: spacing.md, gap: spacing.md },
  factorItem: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  factorDot: { width: 7, height: 7, borderRadius: radius.full, marginTop: 6 },
  factorItemText: { flex: 1 },
  factorItemTitle: { fontFamily: fonts.sansSemiBold, fontSize: 14, lineHeight: 19, color: colors.ink },
  factorItemRole: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft, marginTop: 1, textTransform: 'capitalize' },

  sectionLabel: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  sectionLabelText: { flex: 1, fontFamily: fonts.sansBold, fontSize: 13, letterSpacing: 0.3, color: colors.ink },
  sectionLabelCount: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.inkSoft },
  sectionEmpty: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkFaint, marginBottom: spacing.sm },
  gapList: { gap: spacing.md },
  gapDivider: { height: 1, backgroundColor: colors.line, marginVertical: spacing.xl },

  pathways: { gap: spacing.lg },
  pathwayCard: { ...card, padding: spacing.xl },
  pathwaySelected: { borderColor: colors.teal, borderWidth: 2 },
  pathwayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pathwayName: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.ink },
  pathwayFit: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, marginTop: 4 },
  requires: { gap: 4, marginTop: spacing.md },
  reqRow: { flexDirection: 'row', gap: spacing.sm },
  bullet: { fontFamily: fonts.sans, fontSize: 14, color: colors.teal },
  reqText: { flex: 1, fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  pathwayBtn: { marginTop: spacing.lg, alignItems: 'flex-start' },
  lenderHandoff: { marginTop: spacing.lg },

  reportBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    flexWrap: 'wrap', gap: spacing.md, backgroundColor: colors.surface, borderRadius: radius['2xl'],
    padding: spacing.xl, ...cardShadow,
  },
  reportText: { flex: 1, minWidth: 180, fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },

  reportCard: { ...card, ...cardShadow, padding: spacing.xl },
  reportCardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reportCardTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.ink },
  reportAddress: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.inkSoft, marginTop: 4 },
  reportGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.lg },
  reportStat: { width: '47%', backgroundColor: colors.paper, borderRadius: radius.lg, padding: spacing.md },
  reportStatLabel: { fontFamily: fonts.sans, fontSize: 11.5, color: colors.inkFaint },
  reportStatValue: { fontFamily: fonts.sansBold, fontSize: 15, color: colors.ink, marginTop: 2 },
  reportPros: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft, marginTop: spacing.md },
  reportSaved: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.teal600, marginTop: spacing.sm },
})
