import { useEffect, useMemo, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useJourney } from '../../../journey/useJourney'
import { readinessProgress } from '../../../journey/milestones'
import { PageHeader, Screen } from '../../../components/Screen'
import { EmptyState } from '../../../components/EmptyState'
import { Ring } from '../../../components/Ring'
import { Button } from '../../../components/Button'
import { Pill } from '../../../components/Pill'
import { GapRow } from '../../../components/GapRow'
import { HandoffCard } from '../../../components/HandoffCard'
import { generateAnalysis } from '../../../lib/analysis'
import { card, cardShadow, colors, fonts, radius, spacing, type } from '../../../theme/tokens'

interface Pathway { key: string; name: string; fit: string; requires: string[] }
const PATHWAYS: Pathway[] = [
  { key: 'conventional', name: 'Conventional', fit: 'W-2 income, established US credit', requires: ['2 years US credit history', 'Down payment 3–20%', 'Debt-to-income within limits'] },
  { key: 'fha', name: 'FHA', fit: 'First-time buyers, lower down payment', requires: ['Primary residence', 'Down payment from 3.5%', 'Mortgage insurance'] },
  { key: 'foreign_national', name: 'Foreign national', fit: 'Non-resident or visa buyers without US credit', requires: ['Passport and visa', 'Down payment 25–35%', 'Reserves, often DSCR or non-QM'] },
  { key: 'itin', name: 'ITIN', fit: 'Buyers with an ITIN instead of an SSN', requires: ['ITIN documentation', 'Alternative credit references', 'Down payment 10–20%'] },
]

// Milestone 2: Analysis + Gaps + Financing folded into one guided scroll,
// ending in the readiness report (iterative_step1 §8). Experts appear as
// contextual handoff cards, not a separate destination.
export default function GetReadyTab() {
  const { data, runAnalysis, selectFinancing, generateReport, experts } = useJourney()
  const router = useRouter()

  // Auto-generate the analysis on arrival (fewer interactions).
  useEffect(() => {
    if (data.property && data.profile && !data.journey?.analysis_generated) void runAnalysis()
  }, [data.property, data.profile, data.journey?.analysis_generated, runAnalysis])

  const result = useMemo(
    () => (data.profile && data.property ? generateAnalysis(data.profile, data.property) : null),
    [data.profile, data.property],
  )
  const { score, band } = readinessProgress(data)

  if (!data.property) {
    return (
      <Screen>
        <PageHeader title="Get ready" />
        <EmptyState
          icon="🧭"
          title="Select a home to begin"
          action={<Button onPress={() => router.push('/')}>Browse homes</Button>}
        >
          Pick a property and we assemble your readiness: factors, gaps, and financing, in one place.
        </EmptyState>
      </Screen>
    )
  }

  const possible = result?.factors.filter((f) => f.bucket === 'possible') ?? []
  const attention = result?.factors.filter((f) => f.bucket === 'attention') ?? []
  const blocking = data.gaps.filter((g) => g.severity === 'blocking')
  const attentionGaps = data.gaps.filter((g) => g.severity === 'attention')
  const openBlocking = blocking.filter((g) => !g.resolved).length
  const financing = data.journey?.financing_pathway
  const canReport = openBlocking === 0 && Boolean(financing) && data.gaps.length > 0
  const generated = data.journey?.report_generated

  const insurance = experts.find((e) => e.role === 'insurance')
  const needsInsurance = data.gaps.some((g) => g.category === 'insurance')
  const needsAttorney = data.gaps.some((g) => g.category === 'legal')

  return (
    <Screen>
      <PageHeader
        title="Get ready"
        subtitle="Everything a lender, insurer, and attorney will assess, in one place."
        right={data.property ? <Pill variant="neutral">{data.property.address}</Pill> : undefined}
      />

      {/* readiness ring */}
      <View style={styles.ringCard}>
        <Ring score={score} band={band} />
        <View style={styles.ringText}>
          <Text style={styles.ringTitle}>Your readiness</Text>
          <Text style={styles.ringBody}>
            Resolve blocking gaps and choose a financing pathway, then generate your report.
            The report is saved to your Vault.
          </Text>
        </View>
      </View>

      {/* factor buckets */}
      <View style={styles.buckets}>
        <Bucket title="What is possible" tone="ok" count={possible.length}>
          {possible.map((f, i) => <Factor key={i} title={f.title} detail={f.detail} role={f.handoffRole} />)}
        </Bucket>
        <Bucket title="Needs attention" tone="warn" count={attention.length}>
          {attention.map((f, i) => <Factor key={i} title={f.title} detail={f.detail} role={f.handoffRole} />)}
        </Bucket>
        <Bucket title="Missing" tone="miss" count={blocking.length}>
          {blocking.map((g) => (
            <View key={g.id} style={styles.missItem}>
              <Text style={styles.missText}>
                {g.title}
                {g.resolved ? <Text style={styles.missCheck}> ✓</Text> : null}
              </Text>
            </View>
          ))}
        </Bucket>
      </View>

      {/* close gaps */}
      <Text style={styles.sectionTitle}>Close your gaps</Text>
      <View style={styles.gapList}>
        {[...blocking, ...attentionGaps].map((g) => <GapRow key={g.id} gap={g} />)}
      </View>

      {/* contextual handoffs */}
      {(needsInsurance || needsAttorney) && (
        <View style={styles.handoffs}>
          {needsInsurance && insurance ? <HandoffCard role="insurance" stage="gaps" /> : null}
          {needsAttorney ? <HandoffCard role="attorney" stage="experts" /> : null}
        </View>
      )}

      {/* financing */}
      <Text style={[styles.sectionTitle, styles.sectionSpaced]}>Financing pathway</Text>
      <Text style={styles.financingIntro}>Options to review with a lender. The platform does not pick a loan for you.</Text>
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
                  onPress={() => selectFinancing(p.key, experts.find((e) => e.role === 'lender'))}
                >
                  {sel ? 'Selected, routed to a lender' : 'Review with a lender'}
                </Button>
              </View>
            </View>
          )
        })}
      </View>
      {financing ? <View style={styles.lenderHandoff}><HandoffCard role="lender" stage="financing" /></View> : null}

      {/* generate report */}
      <View style={styles.reportBar}>
        <Text style={styles.reportText}>
          {generated
            ? 'Your readiness report is saved to your Vault.'
            : canReport
              ? 'You have cleared your blocking gaps and chosen a pathway.'
              : `Resolve ${openBlocking} blocking gap${openBlocking === 1 ? '' : 's'}${financing ? '' : ' and choose a financing pathway'} to finish.`}
        </Text>
        {generated ? (
          <Button onPress={() => router.push('/offer')}>Continue to offer →</Button>
        ) : (
          <Button onPress={generateReport} disabled={!canReport}>Generate readiness report</Button>
        )}
      </View>
    </Screen>
  )
}

const TONES: Record<'ok' | 'warn' | 'miss', { border: string; bg: string }> = {
  ok: { border: '#c9e6d5', bg: '#eef7f1' },
  warn: { border: '#e7c9a0', bg: '#fdf6ea' },
  miss: { border: '#e6bdb8', bg: '#fbeeec' },
}

function Bucket({ title, tone, count, children }: { title: string; tone: 'ok' | 'warn' | 'miss'; count: number; children: ReactNode }) {
  const t = TONES[tone]
  return (
    <View style={[styles.bucket, { borderColor: t.border, backgroundColor: t.bg }]}>
      <View style={styles.bucketHead}>
        <Text style={styles.bucketTitle}>{title}</Text>
        <Text style={[styles.bucketCount, type.tnum]}>{count}</Text>
      </View>
      <View style={styles.bucketBody}>
        {count === 0 ? <Text style={styles.bucketEmpty}>Nothing here.</Text> : children}
      </View>
    </View>
  )
}

function Factor({ title, detail, role }: { title: string; detail: string; role?: string }) {
  return (
    <View style={styles.factor}>
      <Text style={styles.factorTitle}>{title}</Text>
      <Text style={styles.factorDetail}>{detail}</Text>
      {role ? <Text style={styles.factorRole}>⚖ Confirmed with a {role}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  ringCard: { ...card, flexDirection: 'row', alignItems: 'center', gap: spacing.xl, padding: spacing.xl, marginBottom: spacing['2xl'] },
  ringText: { flex: 1 },
  ringTitle: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.ink },
  ringBody: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, marginTop: 4 },
  buckets: { gap: spacing.lg, marginBottom: spacing['2xl'] },
  bucket: { borderWidth: 1, borderRadius: radius['2xl'], padding: spacing.lg },
  bucketHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  bucketTitle: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.ink },
  bucketCount: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft },
  bucketBody: { gap: spacing.sm },
  bucketEmpty: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkFaint },
  missItem: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 10 },
  missText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  missCheck: { color: colors.teal600 },
  factor: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md },
  factorTitle: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  factorDetail: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 17, color: colors.inkSoft, marginTop: 4 },
  factorRole: { fontFamily: fonts.sans, fontSize: 11, color: colors.teal600, marginTop: 6 },
  sectionTitle: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.ink, marginBottom: spacing.sm },
  sectionSpaced: { marginTop: spacing['3xl'] },
  gapList: { gap: spacing.md },
  handoffs: { gap: spacing.lg, marginTop: spacing.lg },
  financingIntro: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, marginBottom: spacing.md },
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
    marginTop: spacing['3xl'], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    flexWrap: 'wrap', gap: spacing.md, backgroundColor: colors.surface, borderRadius: radius['2xl'],
    padding: spacing.xl, ...cardShadow,
  },
  reportText: { flex: 1, minWidth: 180, fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
})
