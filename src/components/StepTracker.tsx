import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useJourney } from '../journey/useJourney'
import { computeSteps, activeStepIndex, type ComputedStep, type StepKey } from '../journey/steps'
import { card, cardShadow, colors, fonts, radius, spacing } from '../theme/tokens'

const CELL_W = 88 // width of one step cell (node + label)
const NODE = 40 // node circle diameter
const HALF = CELL_W / 2
const TRACK_PAD = spacing.lg // horizontal padding before the first cell

// Horizontal, scrollable journey tracker. Nine steps from selecting a property to
// the deed recorded. Completed steps are teal with a check and a filled green
// connector; the active step is highlighted; upcoming steps are gray. The focused
// step auto-centers, and completed steps can be scrolled back to and revisited.
//
// On Home (no props) tapping a step navigates to the journey screen at that step.
// On the journey screen, `onSelectStep` swaps the shown panel in place and
// `selectedKey` marks/centers the step currently being viewed.
export function StepTracker({
  onSelectStep, selectedKey,
}: { onSelectStep?: (key: StepKey) => void; selectedKey?: StepKey } = {}) {
  const { data } = useJourney()
  const router = useRouter()
  const scrollRef = useRef<ScrollView>(null)
  const [containerW, setContainerW] = useState(0)

  const steps = useMemo(() => computeSteps(data), [data])
  const activeIdx = useMemo(() => activeStepIndex(steps), [steps])
  const doneCount = useMemo(() => steps.filter((s) => s.status === 'complete').length, [steps])
  const activeStep = steps[activeIdx]

  const selectedIdx = selectedKey ? steps.findIndex((s) => s.key === selectedKey) : -1
  const centerIdx = selectedIdx >= 0 ? selectedIdx : activeIdx
  const headingStep = selectedIdx >= 0 ? steps[selectedIdx] : activeStep

  // Center the focused step in the viewport whenever it (or the layout) changes.
  useEffect(() => {
    if (!containerW) return
    const target = TRACK_PAD + centerIdx * CELL_W + HALF - containerW / 2
    const x = Math.max(0, target)
    const t = setTimeout(() => scrollRef.current?.scrollTo({ x, animated: true }), 60)
    return () => clearTimeout(t)
  }, [centerIdx, containerW])

  const onPressStep = (step: ComputedStep) => {
    if (step.status === 'locked') return // can't jump ahead
    if (onSelectStep) onSelectStep(step.key)
    else router.push(`/journey?focus=${step.key}` as never)
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.eyebrow}>YOUR PROGRESS</Text>
        <Text style={styles.count}>{doneCount} of {steps.length}</Text>
      </View>
      <Text style={styles.activeLabel}>{headingStep.label}</Text>

      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setContainerW(e.nativeEvent.layout.width)}
        contentContainerStyle={styles.track}
      >
        {steps.map((step, i) => {
          const prevComplete = i > 0 && steps[i - 1].status === 'complete'
          const thisComplete = step.status === 'complete'
          const isActive = step.status === 'active'
          const isSelected = step.key === selectedKey
          return (
            <Pressable
              key={step.key}
              onPress={() => onPressStep(step)}
              disabled={step.status === 'locked'}
              style={styles.cell}
            >
              <View style={styles.nodeRow}>
                {/* connector halves — meet at cell boundaries to form one line */}
                {i > 0 && (
                  <View style={[styles.connector, styles.connectorLeft, prevComplete && styles.connectorOn]} />
                )}
                {i < steps.length - 1 && (
                  <View style={[styles.connector, styles.connectorRight, thisComplete && styles.connectorOn]} />
                )}

                {isActive && <View style={styles.halo} />}
                <View
                  style={[
                    styles.node,
                    thisComplete && styles.nodeComplete,
                    isActive && styles.nodeActive,
                    step.status === 'locked' && styles.nodeLocked,
                    isSelected && !isActive && styles.nodeSelected,
                  ]}
                >
                  {thisComplete ? (
                    <Ionicons name="checkmark" size={22} color={colors.white} />
                  ) : (
                    <Text style={[styles.nodeNum, isActive && styles.nodeNumActive]}>{i + 1}</Text>
                  )}
                </View>
              </View>
              <Text
                style={[
                  styles.label,
                  (isActive || isSelected) && styles.labelActive,
                  step.status === 'locked' && styles.labelLocked,
                ]}
                numberOfLines={2}
              >
                {step.short}
              </Text>
            </Pressable>
          )
        })}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { ...card, ...cardShadow, paddingVertical: spacing.lg, paddingHorizontal: 0 },
  head: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
  },
  eyebrow: { fontFamily: fonts.sansBold, fontSize: 12, letterSpacing: 1.2, color: colors.teal600 },
  count: { fontFamily: fonts.sansSemiBold, fontSize: 12.5, color: colors.inkSoft },
  activeLabel: { fontFamily: fonts.display, fontSize: 20, color: colors.ink, paddingHorizontal: spacing.xl, marginTop: 2 },

  track: { paddingTop: spacing.lg, paddingBottom: spacing.xs, paddingHorizontal: spacing.lg },
  cell: { width: CELL_W, alignItems: 'center' },

  nodeRow: { width: CELL_W, height: NODE, alignItems: 'center', justifyContent: 'center' },
  connector: { position: 'absolute', top: NODE / 2 - 1.5, height: 3, backgroundColor: colors.line, borderRadius: 2 },
  connectorLeft: { left: 0, width: HALF },
  connectorRight: { right: 0, width: HALF },
  connectorOn: { backgroundColor: colors.teal },

  halo: {
    position: 'absolute', width: NODE + 12, height: NODE + 12, borderRadius: radius.full,
    backgroundColor: colors.teal50,
  },
  node: {
    width: NODE, height: NODE, borderRadius: radius.full, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface, borderColor: colors.line,
  },
  nodeComplete: { backgroundColor: colors.teal600, borderColor: colors.teal600 },
  nodeActive: { backgroundColor: colors.surface, borderColor: colors.teal },
  nodeLocked: { backgroundColor: colors.surface, borderColor: colors.line },
  nodeSelected: { borderColor: colors.teal600 },
  nodeNum: { fontFamily: fonts.sansBold, fontSize: 15, color: colors.inkFaint },
  nodeNumActive: { color: colors.teal600 },

  label: { fontFamily: fonts.sansMedium, fontSize: 11.5, color: colors.inkSoft, textAlign: 'center', marginTop: 8, width: CELL_W - 8 },
  labelActive: { fontFamily: fonts.sansBold, color: colors.ink },
  labelLocked: { color: colors.inkFaint },
})
