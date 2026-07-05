import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams } from 'expo-router'
import { useJourney } from '../../../journey/useJourney'
import { computeSteps, activeStepIndex, STEPS, type StepKey } from '../../../journey/steps'
import { StepTracker } from '../../../components/StepTracker'
import { StepPanel } from '../../../components/StepPanels'
import { colors, fonts, spacing } from '../../../theme/tokens'

// Steps that advance on their own when complete. Everything else waits for an
// explicit Continue so the buyer can read the result before moving on.
const AUTO = new Set<StepKey>(['select', 'gaps', 'financing'])

// The guided journey hub. The tracker stays pinned at the top; below it, only the
// current step's content is shown. Auto steps transition on completion; manual steps
// show a Continue button. Tapping a completed step parks you on it to review.
export default function JourneyScreen() {
  const { data } = useJourney()
  const { focus } = useLocalSearchParams<{ focus?: string }>()

  const steps = useMemo(() => computeSteps(data), [data])
  const activeKey = steps[activeStepIndex(steps)].key
  const idxOf = (k: StepKey) => STEPS.findIndex((s) => s.key === k)
  const nextKeyOf = (k: StepKey) => STEPS[idxOf(k) + 1]?.key as StepKey | undefined
  const labelOf = (k?: StepKey) => (k ? STEPS[idxOf(k)].label : undefined)

  // pinnedKey null => follow the data-active step. Set when parked on a manual step
  // awaiting Continue. viewingKey => temporarily reviewing an earlier completed step.
  const [pinnedKey, setPinnedKey] = useState<StepKey | null>(null)
  const [viewingKey, setViewingKey] = useState<StepKey | null>(() => {
    const f = focus as StepKey | undefined
    if (f && STEPS.some((s) => s.key === f)) {
      const s = steps.find((x) => x.key === f)
      if (s && s.status === 'complete' && f !== activeKey) return f
    }
    return null
  })

  const cursorKey = pinnedKey ?? activeKey
  const shownKey = viewingKey ?? cursorKey
  const shownStep = steps.find((s) => s.key === shownKey)!
  const reviewing = viewingKey !== null && viewingKey !== cursorKey

  // Pin a manual step once it becomes active, so completing it doesn't auto-skip
  // the review + Continue moment.
  useEffect(() => {
    if (viewingKey) return
    if (pinnedKey === null && !AUTO.has(activeKey)) setPinnedKey(activeKey)
  }, [pinnedKey, viewingKey, activeKey])

  // Every step change opens at the top of the panel, not wherever the previous
  // (possibly longer) step was scrolled to.
  const scrollRef = useRef<ScrollView>(null)
  useEffect(() => { scrollRef.current?.scrollTo({ y: 0, animated: false }) }, [shownKey])

  // Selecting a new property restarts the journey - clear any parked/reviewing state
  // so we don't linger on the previous property's final step.
  const propId = data.property?.id
  const lastProp = useRef(propId)
  useEffect(() => {
    if (propId === lastProp.current) return
    lastProp.current = propId
    setPinnedKey(null)
    setViewingKey(null)
  }, [propId])

  // Returning from the professionals directory (?focus=<step>) re-opens that step.
  const lastFocus = useRef(focus)
  useEffect(() => {
    if (focus === lastFocus.current) return
    lastFocus.current = focus
    const f = focus as StepKey | undefined
    if (!f || !STEPS.some((s) => s.key === f)) return
    const s = steps.find((x) => x.key === f)
    if (!s) return
    if (s.status === 'complete' && f !== activeKey) { setPinnedKey(null); setViewingKey(f) }
    else { setViewingKey(null); setPinnedKey(!AUTO.has(f) && f !== activeKey ? f : null) }
  }, [focus, steps, activeKey])

  const onSelectStep = (k: StepKey) => setViewingKey(k === cursorKey ? null : k)
  const advance = () => { setViewingKey(null); setPinnedKey(null) }

  const showContinue = !reviewing && !AUTO.has(shownKey) && shownKey !== 'deed'

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={styles.trackerWrap}>
        <StepTracker onSelectStep={onSelectStep} selectedKey={shownKey} />
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {reviewing && (
          <Pressable onPress={() => setViewingKey(null)} style={styles.resumeBar}>
            <Text style={styles.resumeText}>
              Reviewing a completed step · <Text style={styles.resumeLink}>Resume {labelOf(cursorKey)} →</Text>
            </Text>
          </Pressable>
        )}
        <StepPanel
          step={shownStep}
          onContinue={showContinue ? advance : undefined}
          nextLabel={labelOf(nextKeyOf(cursorKey))}
        />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  trackerWrap: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  scroll: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: 96 },
  resumeBar: {
    backgroundColor: colors.teal50, borderRadius: 12, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    marginBottom: spacing.lg,
  },
  resumeText: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  resumeLink: { fontFamily: fonts.sansSemiBold, color: colors.teal600 },
})
