import { useMemo } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useJourney } from '../../../journey/useJourney'
import { computeSteps, activeStepIndex } from '../../../journey/steps'
import { Ring } from '../../../components/Ring'
import { Button } from '../../../components/Button'
import { DeedBody } from '../deed'
import { money } from '../../../lib/api'
import { PLAN_STAGES, stageSubsteps } from '../../../lib/autopilot'
import { colors, fonts, radius, spacing, card, cardShadow, type } from '../../../theme/tokens'

const STAGE_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  financing: 'card-outline',
  documents: 'document-text-outline',
  offer: 'send-outline',
  contract: 'create-outline',
  closing: 'business-outline',
  deed: 'ribbon-outline',
}

// Map the data-active journey step to a status-feed stage index, so a reloaded
// in-progress deal still shows the right stage even if the live autoStage is reset.
function stageFromData(activeStepKey: string): number {
  switch (activeStepKey) {
    case 'select':
    case 'readiness':
    case 'gaps':
    case 'financing': return 0
    case 'report': return 1
    case 'offer': return 2
    case 'contract': return 3
    case 'close': return 4
    default: return 5
  }
}

// The Uber "trip in progress" screen. The user set the destination (the property);
// the platform drives the whole deal. We show ONLY status, ETA and cost — no laws,
// financing structures, professional pickers or checklists.
export default function JourneyScreen() {
  const { data, mode, plan, autoStage, autoSubstep } = useJourney()
  const router = useRouter()

  const steps = useMemo(() => computeSteps(data), [data])
  const activeKey = steps[activeStepIndex(steps)].key
  const recorded = data.journey?.stage_data?.deed?.recorded === true

  if (mode !== 'transaction') {
    return (
      <SafeAreaView style={styles.safe} edges={[]}>
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}>🏙️</Text>
          <Text style={styles.emptyTitle}>No purchase in progress</Text>
          <Text style={styles.emptyBody}>Pick the property you want and we’ll take it all the way to your title deed.</Text>
          <View style={{ marginTop: spacing.lg }}>
            <Button onPress={() => router.push('/')}>Choose a property</Button>
          </View>
        </View>
      </SafeAreaView>
    )
  }

  const stages = plan?.stages?.length ? plan.stages : PLAN_STAGES.map((s) => ({ ...s }))
  const current = recorded ? stages.length : (autoStage >= 0 ? autoStage : stageFromData(activeKey))
  const score = Math.round((Math.min(current, stages.length) / stages.length) * 100)
  const band = recorded ? 'Complete' : current >= stages.length ? 'Finishing' : stages[current]?.label

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {recorded ? (
          <DeedBody />
        ) : (
          <>
            <View style={styles.head}>
              <Ring score={score} band={undefined} size={128} />
              <Text style={styles.address} numberOfLines={2}>{data.property?.address}</Text>
              <Text style={styles.now}>{band}</Text>
            </View>

            {/* ETA + cost summary — the only figures the user sees. */}
            <View style={styles.summary}>
              <View style={styles.sumCol}>
                <Text style={styles.sumLabel}>Est. time to deed</Text>
                <Text style={[styles.sumValue, type.tnum]}>
                  {plan?.timeline_days ? `~${Math.max(1, Math.round(plan.timeline_days / 7))} wks` : '—'}
                </Text>
              </View>
              <View style={styles.sumDivider} />
              <View style={styles.sumCol}>
                <Text style={styles.sumLabel}>Closing cost</Text>
                <Text style={[styles.sumValue, type.tnum]}>
                  {plan?.closing_cost != null ? money(plan.closing_cost) : '—'}
                </Text>
              </View>
              <View style={styles.sumDivider} />
              <View style={styles.sumCol}>
                <Text style={styles.sumLabel}>Platform fee</Text>
                <Text style={[styles.sumValue, type.tnum]}>{plan ? money(plan.platform_fee) : '—'}</Text>
              </View>
            </View>

            {/* Status feed — friendly stage labels, no substantive detail. */}
            <View style={styles.feed}>
              {stages.map((s, i) => {
                const done = i < current
                const active = i === current
                return (
                  <View key={s.key} style={styles.feedRow}>
                    <View style={styles.feedRail}>
                      <View style={[styles.dot, done && styles.dotDone, active && styles.dotActive]}>
                        {done ? (
                          <Ionicons name="checkmark" size={14} color={colors.white} />
                        ) : active ? (
                          <ActivityIndicator size="small" color={colors.white} />
                        ) : (
                          <Ionicons name={STAGE_ICON[s.key] ?? 'ellipse-outline'} size={13} color={colors.inkFaint} />
                        )}
                      </View>
                      {i < stages.length - 1 ? <View style={[styles.line, done && styles.lineDone]} /> : null}
                    </View>
                    <View style={styles.feedBody}>
                      <Text style={[styles.feedLabel, (done || active) && styles.feedLabelOn]}>{s.label}</Text>
                      {active ? (
                        <View style={styles.subList}>
                          {stageSubsteps(s.key, plan).map((line, si) => {
                            const subDone = si < autoSubstep
                            const subActive = si === autoSubstep
                            if (si > autoSubstep) return null   // reveal progressively
                            return (
                              <View key={si} style={styles.subRow}>
                                {subDone ? (
                                  <Ionicons name="checkmark-circle" size={13} color={colors.teal600} />
                                ) : (
                                  <ActivityIndicator size="small" color={colors.inkSoft} />
                                )}
                                <Text style={[styles.subText, subActive && styles.subTextActive]} numberOfLines={2}>
                                  {line}
                                </Text>
                              </View>
                            )
                          })}
                        </View>
                      ) : (
                        <Text style={styles.feedMeta}>{done ? 'Done' : 'Up next'}</Text>
                      )}
                    </View>
                  </View>
                )
              })}
            </View>

            {plan?.professionals?.length ? (
              <View style={styles.team}>
                <Ionicons name="people-outline" size={15} color={colors.teal600} />
                <Text style={styles.teamText}>
                  {plan.professionals.length} licensed specialists working on your behalf
                </Text>
              </View>
            ) : null}

            <Text style={styles.footnote}>
              Sit back — we handle financing, documents and every professional for you.
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  scroll: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: 96 },

  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  emptyEmoji: { fontSize: 40 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 24, color: colors.ink, marginTop: spacing.md },
  emptyBody: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, textAlign: 'center', marginTop: spacing.sm, maxWidth: 340 },

  head: { alignItems: 'center', marginBottom: spacing.xl },
  address: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.ink, textAlign: 'center', marginTop: spacing.lg },
  now: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.teal600, marginTop: 4 },

  summary: {
    ...card, ...cardShadow, flexDirection: 'row', alignItems: 'stretch',
    paddingVertical: spacing.lg, paddingHorizontal: spacing.md, marginBottom: spacing.xl,
  },
  sumCol: { flex: 1, alignItems: 'center' },
  sumDivider: { width: 1, backgroundColor: colors.line },
  sumLabel: { fontFamily: fonts.sansBold, fontSize: 9.5, letterSpacing: 0.3, textTransform: 'uppercase', color: colors.inkFaint, textAlign: 'center' },
  sumValue: { fontFamily: fonts.sansExtraBold, fontSize: 17, color: colors.ink, marginTop: 5 },

  feed: { ...card, ...cardShadow, padding: spacing.lg },
  feedRow: { flexDirection: 'row', gap: spacing.md },
  feedRail: { alignItems: 'center', width: 28 },
  dot: {
    width: 28, height: 28, borderRadius: radius.full, backgroundColor: colors.paper,
    borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center',
  },
  dotDone: { backgroundColor: colors.teal600, borderColor: colors.teal600 },
  dotActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  line: { width: 2, flex: 1, backgroundColor: colors.line, marginVertical: 2 },
  lineDone: { backgroundColor: colors.teal600 },
  feedBody: { flex: 1, paddingBottom: spacing.lg },
  feedLabel: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.inkFaint },
  feedLabelOn: { color: colors.ink },
  feedMeta: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  subList: { marginTop: spacing.sm, gap: 7 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  subText: { flex: 1, fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 16, color: colors.inkSoft },
  subTextActive: { fontFamily: fonts.sansSemiBold, color: colors.ink },

  team: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.lg,
    backgroundColor: colors.teal50, borderRadius: radius.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  teamText: { flex: 1, fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.ink },

  footnote: { fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 18, color: colors.inkFaint, textAlign: 'center', marginTop: spacing.xl },
})
