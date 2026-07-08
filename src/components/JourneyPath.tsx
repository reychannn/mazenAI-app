import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, fonts, radius, spacing } from '../theme/tokens'

// Animated "walk to your new home" progress path. An avatar walks along a path of
// stage checkpoints and hops forward as each stage completes; the final destination
// is the house (your title deed / keys). Replaces the old vertical status feed with
// a single glanceable metaphor: how far along the journey home you are.
//
// `current` is the index of the active stage (== number of completed stages). When
// current >= stages.length the deal is done and the avatar stands at the house.

export interface PathStage {
  key: string
  label: string
}

// Compact one-word labels shown under each checkpoint (the stage labels are full
// sentences like "Arranging your financing").
const SHORT: Record<string, string> = {
  financing: 'Financing',
  documents: 'Documents',
  offer: 'Offer',
  contract: 'Contract',
  closing: 'Closing',
  deed: 'Title',
}

const NODE = 34 // checkpoint circle diameter
const HOUSE = 46 // terminal house node diameter
const EDGE = HOUSE / 2 + 4 // horizontal inset so the widest node never clips
const AVATAR = 30 // avatar emoji font size
const RAIL_Y = AVATAR + 14 // vertical offset of the path rail from the top of the stage

function shortLabel(stage: PathStage): string {
  return SHORT[stage.key] ?? stage.label
}

export function JourneyPath({
  stages, current,
}: { stages: PathStage[]; current: number }) {
  const [width, setWidth] = useState(0)

  // One driver in [0, 1] positions both the avatar and the filled trail. The house
  // is a terminal node after the last stage, so there are stages.length + 1 slots.
  const slots = stages.length + 1
  const houseIdx = stages.length
  const target = Math.min(Math.max(current, 0), houseIdx)
  const reached = current >= houseIdx

  const progress = useRef(new Animated.Value(0)).current
  const bob = useRef(new Animated.Value(0)).current

  // Walk the avatar to the active checkpoint whenever progress advances.
  useEffect(() => {
    Animated.spring(progress, {
      toValue: slots > 1 ? target / (slots - 1) : 0,
      useNativeDriver: false, // we animate left/width (layout props)
      friction: 9,
      tension: 42,
    }).start()
  }, [target, slots, progress])

  // Continuous gentle walking bob while on the road; settles once home.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 460, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 460, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    )
    if (!reached) loop.start()
    return () => loop.stop()
  }, [reached, bob])

  const inner = width - EDGE * 2 // center-to-center span of the first and last slot
  const gap = slots > 1 ? inner / (slots - 1) : 0
  const slotCenter = (i: number) => EDGE + i * gap

  const trailWidth = progress.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(inner, 0)] })
  const avatarLeft = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [slotCenter(0) - AVATAR / 2, slotCenter(houseIdx) - AVATAR / 2],
  })
  const bobY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -7] })
  const bobTilt = bob.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '4deg'] })

  const activeStage = target < houseIdx ? stages[target] : undefined
  const caption = reached
    ? "You're home 🎉"
    : activeStage
      ? activeStage.label
      : 'Getting started'

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {/* Avatar caption — what the avatar is doing right now. */}
      <View style={styles.captionWrap}>
        <Text style={styles.caption} numberOfLines={1}>{caption}</Text>
      </View>

      {width > 0 && (
        <View style={styles.stage}>
          {/* Avatar — walks (bobs) and slides to the active checkpoint. */}
          <Animated.View
            style={[
              styles.avatar,
              { left: avatarLeft, transform: [{ translateY: bobY }, { rotate: bobTilt }] },
            ]}
            pointerEvents="none"
          >
            <Text style={styles.avatarEmoji}>{reached ? '🧍' : '🚶'}</Text>
          </Animated.View>

          {/* The road: a base rail, a filled teal trail behind the avatar. */}
          <View style={[styles.rail, { top: RAIL_Y, left: slotCenter(0), width: Math.max(inner, 0) }]} />
          <Animated.View style={[styles.railFill, { top: RAIL_Y, left: slotCenter(0), width: trailWidth }]} />

          {/* Checkpoints + terminal house. */}
          {stages.map((s, i) => {
            const done = i < current
            const active = i === current
            return (
              <View key={s.key} style={[styles.nodeCol, { left: slotCenter(i) - NODE / 2, top: RAIL_Y - NODE / 2 }]}>
                {active && <View style={styles.halo} />}
                <View style={[styles.node, done && styles.nodeDone, active && styles.nodeActive]}>
                  {done ? (
                    <Ionicons name="checkmark" size={18} color={colors.white} />
                  ) : (
                    <Text style={[styles.nodeNum, active && styles.nodeNumActive]}>{i + 1}</Text>
                  )}
                </View>
                <Text style={[styles.tick, (done || active) && styles.tickOn]} numberOfLines={1}>
                  {shortLabel(s)}
                </Text>
              </View>
            )
          })}

          {/* Terminal house node — the destination (your keys). */}
          <View style={[styles.nodeCol, { left: slotCenter(houseIdx) - HOUSE / 2, top: RAIL_Y - HOUSE / 2, width: HOUSE }]}>
            {reached && <View style={styles.houseGlow} />}
            <View style={[styles.house, reached && styles.houseReached]}>
              <Text style={styles.houseEmoji}>🏠</Text>
            </View>
            <Text style={[styles.tick, reached && styles.tickOn]} numberOfLines={1}>
              {reached ? 'Home' : 'Keys'}
            </Text>
          </View>
        </View>
      )}
    </View>
  )
}

const STAGE_H = RAIL_Y + HOUSE / 2 + 24 // avatar + rail + (tallest) node + label row

const styles = StyleSheet.create({
  wrap: { paddingTop: spacing.xs },
  captionWrap: { alignItems: 'center', marginBottom: spacing.xs },
  caption: { fontFamily: fonts.sansSemiBold, fontSize: 13.5, color: colors.teal600 },

  stage: { height: STAGE_H, position: 'relative' },

  avatar: { position: 'absolute', top: 0, width: AVATAR, alignItems: 'center', zIndex: 3 },
  avatarEmoji: { fontSize: AVATAR, lineHeight: AVATAR + 2, textAlign: 'center' },

  rail: { position: 'absolute', height: 4, borderRadius: 2, backgroundColor: colors.line },
  railFill: { position: 'absolute', height: 4, borderRadius: 2, backgroundColor: colors.teal },

  nodeCol: { position: 'absolute', width: NODE, alignItems: 'center' },
  halo: {
    position: 'absolute', top: -6, width: NODE + 12, height: NODE + 12,
    borderRadius: radius.full, backgroundColor: colors.teal50,
  },
  node: {
    width: NODE, height: NODE, borderRadius: radius.full, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface, borderColor: colors.line,
  },
  nodeDone: { backgroundColor: colors.teal600, borderColor: colors.teal600 },
  nodeActive: { backgroundColor: colors.surface, borderColor: colors.teal },
  nodeNum: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.inkFaint },
  nodeNumActive: { color: colors.teal600 },

  house: {
    width: HOUSE, height: HOUSE, borderRadius: radius.lg, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.teal50, borderColor: colors.teal,
  },
  houseReached: { backgroundColor: colors.teal600, borderColor: colors.teal600 },
  houseGlow: {
    position: 'absolute', top: -7, width: HOUSE + 14, height: HOUSE + 14,
    borderRadius: radius['2xl'], backgroundColor: colors.teal50,
  },
  houseEmoji: { fontSize: 24, lineHeight: 28 },

  tick: {
    fontFamily: fonts.sansMedium, fontSize: 9.5, color: colors.inkFaint,
    marginTop: 6, textAlign: 'center', width: 60,
  },
  tickOn: { fontFamily: fonts.sansBold, color: colors.ink },
})
