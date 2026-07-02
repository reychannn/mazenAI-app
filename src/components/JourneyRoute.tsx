import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useJourney } from '../journey/useJourney'
import { MILESTONES } from '../journey/milestones'
import type { StageStatus } from '../lib/types'
import { colors, fonts, radius, spacing } from '../theme/tokens'

const HINT: Record<string, string> = {
  selected: 'start here', get_ready: 'readiness', offer: 'agent',
  contract: 'title', close: 'attorney', deed: 'recorded',
}

// The transaction track as a route, not a progress bar. Dark navy card with six
// stops. Reflects real milestone status in transaction mode; honest preview while browsing.
export function JourneyRoute({ compact = false }: { compact?: boolean }) {
  const { mode, milestoneStatus } = useJourney()
  const router = useRouter()

  const statusFor = (key: string, i: number): StageStatus => {
    if (mode === 'transaction') return milestoneStatus(key as never)
    return i === 0 ? 'active' : 'locked'
  }

  return (
    <View style={[styles.wrap, compact ? styles.wrapCompact : styles.wrapFull]}>
      {!compact && (
        <View style={styles.head}>
          <Text style={styles.eyebrow}>{mode === 'transaction' ? 'YOUR PROGRESS' : 'AFTER YOU CHOOSE A HOME'}</Text>
          <Text style={styles.title}>Your path to the keys</Text>
          <Text style={styles.blurb}>
            Browse freely. The moment you pick a property, we map every step to the deed and connect
            you to the right licensed professional at each one.
          </Text>
        </View>
      )}

      <View style={styles.stops}>
        {MILESTONES.map((m, i) => {
          const st = statusFor(m.key, i)
          const sub = st === 'complete' ? 'done' : st === 'active' ? 'in progress' : HINT[m.key]
          return (
            <Pressable key={m.key} onPress={() => router.push(m.route as never)} style={styles.stop}>
              <View
                style={[
                  styles.dot, compact ? styles.dotCompact : styles.dotFull,
                  st === 'complete' && styles.dotComplete,
                  st === 'active' && styles.dotActive,
                  st === 'locked' && styles.dotLocked,
                ]}
              >
                <Text style={[styles.dotText, (st === 'complete' || st === 'active') && styles.dotTextDark]}>
                  {st === 'complete' ? '✓' : i + 1}
                </Text>
              </View>
              <Text style={[styles.stopLabel, st === 'locked' && styles.stopLabelLocked]} numberOfLines={1}>
                {m.label}
              </Text>
              {!compact && <Text style={styles.stopSub}>{sub}</Text>}
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius['3xl'], backgroundColor: colors.ink, overflow: 'hidden' },
  wrapFull: { paddingHorizontal: spacing['2xl'], paddingVertical: spacing['3xl'] },
  wrapCompact: { paddingHorizontal: spacing.xl, paddingVertical: spacing.lg },
  head: { marginBottom: spacing['2xl'] },
  eyebrow: { fontFamily: fonts.sansBold, fontSize: 12, letterSpacing: 1, color: colors.teal, marginBottom: 6 },
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.white },
  blurb: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,0.7)', marginTop: 6 },
  stops: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.lg },
  stop: { width: '33.33%', alignItems: 'center' },
  dot: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, borderWidth: 2, marginBottom: 8 },
  dotFull: { width: 34, height: 34 },
  dotCompact: { width: 30, height: 30 },
  dotComplete: { backgroundColor: colors.teal, borderColor: colors.teal },
  dotActive: { backgroundColor: colors.white, borderColor: colors.white },
  dotLocked: { backgroundColor: colors.ink2, borderColor: 'rgba(255,255,255,0.3)' },
  dotText: { fontFamily: fonts.sansBold, fontSize: 13, color: 'rgba(255,255,255,0.8)' },
  dotTextDark: { color: colors.ink },
  stopLabel: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.white, textAlign: 'center' },
  stopLabelLocked: { color: 'rgba(255,255,255,0.55)' },
  stopSub: { fontFamily: fonts.sans, fontSize: 11.5, color: 'rgba(255,255,255,0.5)', marginTop: 2, textAlign: 'center' },
})
