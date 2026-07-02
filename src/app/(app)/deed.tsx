import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Screen, PageHeader } from '../../components/Screen'
import { EmptyState } from '../../components/EmptyState'
import { Button } from '../../components/Button'
import { Pill } from '../../components/Pill'
import { useJourney } from '../../journey/useJourney'
import { CHECKLISTS } from '../../journey/requirements'
import { card, colors, fonts, radius, spacing } from '../../theme/tokens'

// Terminal milestone. Title deed recorded. Calm, not a game reward.
export default function DeedScreen() {
  const { data, setChecklistItem, milestoneStatus, mode } = useJourney()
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

  const locked = milestoneStatus('deed') === 'locked'
  const recorded = data.journey?.stage_data?.deed?.recorded === true
  const item = CHECKLISTS.deed![0]

  if (locked) {
    return (
      <Screen>
        <PageHeader title="Deed recorded" />
        <View style={styles.centerCard}>
          <Text style={styles.emoji}>🔒</Text>
          <Text style={styles.cardTitle}>Almost there</Text>
          <Text style={styles.cardBody}>Complete the closing checklist to reach the final step.</Text>
          <View style={styles.actionSingle}>
            <Button variant="ghost" onPress={() => router.push('/close')}>Go to closing</Button>
          </View>
        </View>
      </Screen>
    )
  }

  if (!recorded) {
    return (
      <Screen>
        <PageHeader title="Record the deed" subtitle="The final step, recorded with the Clerk of Court." />
        <View style={styles.centerCard}>
          <Text style={styles.emoji}>🏛️</Text>
          <Text style={styles.cardTitle}>Ready to record</Text>
          <Text style={styles.cardBody}>
            Your closing attorney records the deed. This is the moment ownership transfers.
          </Text>
          <View style={styles.actionSingle}>
            <Button onPress={() => setChecklistItem('deed', item.id, true)}>Mark deed recorded</Button>
          </View>
        </View>
      </Screen>
    )
  }

  return (
    <Screen>
      <PageHeader title="Title deed recorded" />
      <View style={styles.celebrateCard}>
        <View style={styles.tealCircle}>
          <Text style={styles.tealCheck}>✓</Text>
        </View>
        <Text style={styles.celebrateTitle}>Title deed recorded</Text>
        <Text style={styles.celebrateBody}>
          Congratulations. The journey is complete. You moved from browsing to a recorded deed with the
          right licensed professional at every regulated moment.
        </Text>
        <View style={styles.pillRow}>
          <Pill variant="teal">Journey complete</Pill>
        </View>
        <View style={styles.actionRow}>
          <Button variant="ghost" onPress={() => router.push('/vault')}>View your report</Button>
          <Button onPress={() => router.push('/')}>Back to homes</Button>
        </View>
      </View>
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
  celebrateCard: { ...card, padding: spacing['4xl'], alignItems: 'center' },
  tealCircle: {
    width: 64, height: 64, borderRadius: radius.full, backgroundColor: colors.teal,
    alignItems: 'center', justifyContent: 'center',
  },
  tealCheck: { fontSize: 28, color: colors.white },
  celebrateTitle: {
    fontFamily: fonts.display, fontSize: 30, color: colors.ink,
    marginTop: spacing.lg, textAlign: 'center',
  },
  celebrateBody: {
    fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.inkSoft,
    marginTop: spacing.sm, textAlign: 'center', maxWidth: 480,
  },
  pillRow: { marginTop: spacing.lg, flexDirection: 'row', justifyContent: 'center' },
  actionRow: {
    marginTop: spacing.xl, flexDirection: 'row', justifyContent: 'center',
    alignItems: 'center', gap: spacing.md,
  },
})
