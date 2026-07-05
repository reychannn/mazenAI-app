import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Screen, PageHeader } from '../../components/Screen'
import { EmptyState } from '../../components/EmptyState'
import { Button } from '../../components/Button'
import { Pill } from '../../components/Pill'
import { Confetti } from '../../components/Confetti'
import { useJourney } from '../../journey/useJourney'
import { card, colors, fonts, radius, spacing } from '../../theme/tokens'

// The deed step's inner content (record / celebrate), with no screen chrome.
// Reused by the standalone Deed screen and the Home journey step panel.
export function DeedBody() {
  const { data, recordDeed, milestoneStatus } = useJourney()
  const router = useRouter()

  const locked = milestoneStatus('deed') === 'locked'
  const recorded = data.journey?.stage_data?.deed?.recorded === true

  if (locked) {
    return (
      <View style={styles.centerCard}>
        <Text style={styles.emoji}>🔒</Text>
        <Text style={styles.cardTitle}>Almost there</Text>
        <Text style={styles.cardBody}>Complete the closing checklist to reach the final step.</Text>
      </View>
    )
  }

  if (!recorded) {
    return (
      <View style={styles.centerCard}>
        <Text style={styles.emoji}>🏛️</Text>
        <Text style={styles.cardTitle}>Ready to record</Text>
        <Text style={styles.cardBody}>
          Your closing attorney records the deed. This is the moment ownership transfers.
        </Text>
        <View style={styles.actionSingle}>
          <Button onPress={recordDeed}>Mark deed recorded</Button>
        </View>
      </View>
    )
  }

  return (
    <View style={styles.celebrateWrap}>
      <View style={styles.celebrateCard}>
        <View style={styles.deedBadge}>
          <Text style={styles.deedEmoji}>📜</Text>
        </View>
        <Text style={styles.celebrateTitle}>Title deed recorded</Text>
        <Text style={styles.celebrateBody}>Congratulations!</Text>
        <View style={styles.pillRow}>
          <Pill variant="teal">Journey complete</Pill>
        </View>
        <View style={styles.actionRow}>
          <Button fullWidth onPress={() => router.push('/')}>Back to homes</Button>
          <Button variant="ghost" fullWidth onPress={() => router.push('/vault')}>View your report</Button>
        </View>
      </View>
      <Confetti />
    </View>
  )
}

// Terminal milestone. Title deed recorded. Calm, not a game reward.
export default function DeedScreen() {
  const { mode } = useJourney()
  const router = useRouter()

  if (mode !== 'transaction') {
    return (
      <Screen>
        <PageHeader title="Deed recorded" />
        <EmptyState
          icon="🏛️"
          title="Select a home to begin your journey"
          action={<Button onPress={() => router.push('/')}>Browse homes</Button>}
        />
      </Screen>
    )
  }

  return (
    <Screen>
      <PageHeader title="Title deed recorded" />
      <DeedBody />
    </Screen>
  )
}

const styles = StyleSheet.create({
  centerCard: { ...card, padding: spacing['3xl'], alignItems: 'center' },
  emoji: { fontSize: 36 },
  cardTitle: {
    fontFamily: fonts.display, fontSize: 22, color: colors.ink,
    marginTop: spacing.md, textAlign: 'center',
  },
  cardBody: {
    fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.inkSoft,
    marginTop: spacing.xs, textAlign: 'center', maxWidth: 420,
  },
  actionSingle: { marginTop: spacing.lg, alignItems: 'center' },
  celebrateWrap: { position: 'relative' },
  celebrateCard: { ...card, paddingVertical: spacing['3xl'], paddingHorizontal: spacing['2xl'], alignItems: 'center' },
  deedBadge: {
    width: 76, height: 76, borderRadius: radius.full, backgroundColor: colors.teal50,
    alignItems: 'center', justifyContent: 'center',
  },
  deedEmoji: { fontSize: 40 },
  celebrateTitle: {
    fontFamily: fonts.display, fontSize: 28, color: colors.ink,
    marginTop: spacing.lg, textAlign: 'center',
  },
  celebrateBody: {
    fontFamily: fonts.sans, fontSize: 16, lineHeight: 22, color: colors.inkSoft,
    marginTop: spacing.sm, textAlign: 'center',
  },
  pillRow: { marginTop: spacing.lg, flexDirection: 'row', justifyContent: 'center' },
  actionRow: { marginTop: spacing.xl, alignSelf: 'stretch', gap: spacing.md },
})
