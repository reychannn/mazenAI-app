import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Screen, PageHeader } from './Screen'
import { EmptyState } from './EmptyState'
import { HandoffCard } from './HandoffCard'
import { Button } from './Button'
import { Pill } from './Pill'
import { useJourney } from '../journey/useJourney'
import { MILESTONES } from '../journey/milestones'
import { CHECKLISTS } from '../journey/requirements'
import type { StageKey } from '../lib/types'
import { card, colors, radius, spacing, type } from '../theme/tokens'

// The checklist card + licensed-human handoff for a transaction stage, with no
// screen chrome. Reused by the standalone ChecklistStage screen and by the Home
// journey screen's step panel.
export function ChecklistBody({ stage }: { stage: StageKey }) {
  const { data, setChecklistItem, milestoneStatus } = useJourney()
  const milestone = MILESTONES.find((m) => m.checklistStage === stage)!
  const items = CHECKLISTS[stage] ?? []
  const state = data.journey?.stage_data?.[stage] ?? {}
  const locked = milestoneStatus(milestone.key) === 'locked'

  return (
    <>
      <View style={styles.checklistCard}>
        <Text style={styles.checklistTitle}>Checklist</Text>
        <View style={styles.rows}>
          {items.map((it) => {
            const done = state[it.id] === true
            return (
              <Pressable
                key={it.id}
                disabled={locked}
                onPress={() => setChecklistItem(stage, it.id, !done)}
                style={[styles.row, done ? styles.rowDone : styles.rowIdle, locked && styles.rowLocked]}
              >
                <View style={[styles.checkbox, done ? styles.checkboxDone : styles.checkboxIdle]}>
                  {done ? <Text style={styles.checkMark}>✓</Text> : null}
                </View>
                <Text style={[styles.rowLabel, done ? styles.rowLabelDone : styles.rowLabelIdle]}>{it.label}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      {milestone.handoffRole ? (
        <View style={styles.handoff}>
          <HandoffCard role={milestone.handoffRole} stage={stage} />
        </View>
      ) : null}
    </>
  )
}

// Offer -> Under contract -> Close: a checklist plus the licensed-human handoff.
// One shared component; Expo Router renders it from three route files.
export function ChecklistStage({ stage }: { stage: StageKey }) {
  const { milestoneStatus, mode } = useJourney()
  const router = useRouter()

  const milestone = MILESTONES.find((m) => m.checklistStage === stage)!
  const idx = MILESTONES.findIndex((m) => m.key === milestone.key)
  const nextMilestone = MILESTONES[idx + 1]
  const status = milestoneStatus(milestone.key)
  const complete = status === 'complete'
  const locked = status === 'locked'

  if (mode !== 'transaction') {
    return (
      <Screen>
        <PageHeader title={milestone.label} />
        <EmptyState
          icon="🧭"
          title="Select a home to begin your journey"
          action={<Button onPress={() => router.push('/')}>Browse homes</Button>}
        />
      </Screen>
    )
  }

  return (
    <Screen>
      <PageHeader
        title={milestone.label}
        right={
          <Pill variant={complete ? 'good' : locked ? 'neutral' : 'attention'}>
            {complete ? 'Complete' : locked ? 'Locked' : 'In progress'}
          </Pill>
        }
      />

      {locked ? (
        <View style={styles.note}>
          <Text style={styles.noteText}>This step unlocks once you finish the previous milestone.</Text>
        </View>
      ) : null}

      <ChecklistBody stage={stage} />

      {nextMilestone ? (
        <View style={styles.continue}>
          <Button onPress={() => router.push(nextMilestone.route as never)} disabled={!complete}>
            {complete ? `Continue: ${nextMilestone.label} →` : 'Complete the checklist to continue'}
          </Button>
        </View>
      ) : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  note: { ...card, padding: spacing.lg, marginBottom: spacing.xl },
  noteText: { ...type.bodySoft, fontSize: 13, lineHeight: 18 },
  checklistCard: { ...card, padding: spacing.xl },
  checklistTitle: { ...type.h3, marginBottom: spacing.md },
  rows: { gap: spacing.sm },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    borderRadius: radius.lg, borderWidth: 1, padding: spacing.md,
  },
  rowIdle: { borderColor: colors.line },
  rowDone: { borderColor: colors.teal, backgroundColor: colors.teal50 },
  rowLocked: { opacity: 0.6 },
  checkbox: {
    width: 20, height: 20, borderRadius: 6,
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxIdle: { borderWidth: 1, borderColor: colors.line },
  checkboxDone: { backgroundColor: colors.teal },
  checkMark: { color: colors.white, fontSize: 13, fontWeight: '700' },
  rowLabel: { ...type.body, fontSize: 13, flexShrink: 1 },
  rowLabelIdle: { color: colors.inkSoft },
  rowLabelDone: { color: colors.ink },
  handoff: { marginTop: spacing.xl },
  continue: { marginTop: spacing['2xl'], alignItems: 'flex-end' },
})
