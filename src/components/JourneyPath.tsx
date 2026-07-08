import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, fonts, radius, spacing } from '../theme/tokens'

// Vertical "walk-home" timeline, ported from the PropAI Walk Tracker prototype.
// A character stands (breathing) on the active checkpoint and plays an 8-frame walk
// cycle while GLIDING down to the next as each stage completes. It lands dead-center
// on the new circle; ONLY THEN does the finished stage's sub-task list collapse and
// the next one's expand. The character's Y is bound to the live layout, so it rides
// up smoothly as the previous list collapses. Arrivals celebrate (pulse, toast,
// confetti). The destination is the house (your keys).

export interface PathStage {
  key: string
  label: string
}

// ---- character sprites (transparent, from the prototype sheet) ------------------
const STATIC = require('../assets/walk/staticPose.png')
const WALK = require('../assets/walk/walkSprite.png') // 8 frames, 216px each, horizontal
const FRAMES = 8
const OW = 216
const OH = 349
const OWc = 95 // character horizontal center within the frame
const BASE_Y = 341 // character feet within the frame

const CHAR_H = 66
const SCALE = CHAR_H / OH
const CHAR_W = Math.round(OW * SCALE)
const FEET_OFF = BASE_Y * SCALE
const HEAD_OFF = OWc * SCALE

// ---- geometry ------------------------------------------------------------------
// Node-to-node spacing (HEADER_H) is kept > CHAR_H + node radius so a landed
// character never overlaps the circle above it. A node's own sub-tasks sit BELOW it,
// so its center only depends on the sub-task heights of the rows ABOVE it — which we
// track as Animated values and feed straight into the character's position.
const NODE_AREA = 48 // node/label header height (node top-aligned within it)
const NODE_CENTER = NODE_AREA / 2
const HEADER_H = 94 // collapsed node-to-node distance
const GAP_BELOW = HEADER_H - NODE_AREA // rail run below each header
const RAIL_W = 46
const SUB_H = 26
const SUB_PAD = 10
const TOP_PAD = Math.ceil(FEET_OFF - NODE_CENTER + 6)

const WALK_MS = 1040
const FRAME_MS = 92
const BOB = 2.4

const CONST_FEET = (i: number) => TOP_PAD + i * HEADER_H + NODE_CENTER - FEET_OFF
const NC = (i: number) => TOP_PAD + i * HEADER_H + NODE_CENTER // numeric node center (rows above collapsed)
const RAIL_CX = RAIL_W / 2

// ================================================================================
function Confetti({ x, y, big }: { x: number; y: number; big?: boolean }) {
  const pieces = useRef(
    Array.from({ length: big ? 26 : 16 }, (_, k) => {
      const ang = (-90 + (seeded(k) * 150 - 75)) * (Math.PI / 180)
      const spd = 46 + seeded(k + 7) * 78
      return {
        v: new Animated.Value(0),
        dx: Math.cos(ang) * spd,
        dy: 60 + seeded(k + 3) * 120,
        rot: (seeded(k + 11) * 720 - 360) | 0,
        col: CONFETTI_COLORS[k % CONFETTI_COLORS.length],
        sz: 5 + seeded(k + 5) * 5,
        round: seeded(k + 2) < 0.4,
      }
    }),
  ).current
  useEffect(() => {
    Animated.stagger(
      12,
      pieces.map((p) => Animated.timing(p.v, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: false })),
    ).start()
  }, [pieces])
  return (
    <>
      {pieces.map((p, k) => (
        <Animated.View
          key={k}
          pointerEvents="none"
          style={{
            position: 'absolute', left: x, top: y - 8, width: p.sz, height: p.round ? p.sz : p.sz * 0.6,
            borderRadius: p.round ? p.sz : 1, backgroundColor: p.col,
            opacity: p.v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
              { translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, p.dy] }) },
              { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rot}deg`] }) },
            ],
          }}
        />
      ))}
    </>
  )
}
const CONFETTI_COLORS = ['#0d9488', '#16a34a', '#f6b93b', '#ef6f6c', '#3b82f6', '#12b3a3']
function seeded(n: number): number {
  const s = Math.sin(n * 12.9898) * 43758.5453
  return s - Math.floor(s)
}

function Spinner() {
  const spin = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }))
    loop.start()
    return () => loop.stop()
  }, [spin])
  return <Animated.View style={[styles.spinner, { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]} />
}

function PulseRing() {
  const p = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(p, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }).start()
  }, [p])
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.pulse, { opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }), transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.55, 2.2] }) }] }]}
    />
  )
}

// ================================================================================
type Line = { t: string; state: 'done' | 'active' }
function StageRow({
  stage, index, current, isKeys, lines, subHVal, walking, from, fillP, celebrating,
}: {
  stage: PathStage
  index: number
  current: number
  isKeys: boolean
  lines: Line[]
  subHVal: Animated.Value
  walking: boolean
  from: number
  fillP: Animated.Value
  celebrating: boolean
}) {
  const done = index < current
  const active = index === current
  const keysReached = isKeys && current >= index

  const segDone = index < current
  const segActive = walking && index === from
  const fillHeight = segDone ? '100%' : segActive ? fillP.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) : '0%'

  const subtitle = isKeys
    ? keysReached ? 'You made it! 🎉' : 'Final destination'
    : done ? 'Done' : active ? 'In progress' : 'Up next'
  const headColor = keysReached || active ? colors.teal600 : done ? '#16283f' : '#aeb7c2'

  return (
    <View style={styles.row}>
      <View style={styles.rail}>
        <View style={styles.nodeSlot}>
          {celebrating && <PulseRing />}
          {isKeys ? (
            <View style={[styles.house, keysReached && styles.houseDone]}><Text style={styles.houseEmoji}>🏠</Text></View>
          ) : done ? (
            <View style={styles.nodeDone}><Ionicons name="checkmark" size={22} color={colors.white} /></View>
          ) : active ? (
            <View style={styles.nodeActive} />
          ) : (
            <View style={styles.nodeTodo}><Text style={styles.nodeNum}>{index + 1}</Text></View>
          )}
        </View>
        {!isKeys && (
          <View style={styles.connector}>
            <View style={styles.connectorBase} />
            <Animated.View style={[styles.connectorFill, { height: fillHeight as never }]} />
          </View>
        )}
      </View>

      <View style={styles.body}>
        <View style={styles.bodyHead}>
          <Text style={[styles.label, { color: headColor }]} numberOfLines={2}>{stage.label}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <Animated.View style={[styles.subWrap, { height: subHVal }]}>
          {lines.map((ln, si) => (
            <View key={si} style={styles.subRow}>
              {ln.state === 'done' ? (
                <View style={styles.subDone}><Ionicons name="checkmark" size={12} color={colors.white} /></View>
              ) : (
                <Spinner />
              )}
              <Text style={[styles.subText, ln.state === 'active' && styles.subTextActive]} numberOfLines={2}>{ln.t}</Text>
            </View>
          ))}
        </Animated.View>
      </View>
    </View>
  )
}

// ================================================================================
export function JourneyPath({
  stages, current, substeps = [], subCurrent = -1,
}: {
  stages: PathStage[]
  current: number
  substeps?: string[]
  subCurrent?: number
}) {
  const last = stages.length
  const clamped = Math.min(Math.max(current, 0), last)

  const charP = useRef(new Animated.Value(1)).current
  const fillP = useRef(new Animated.Value(0)).current
  const breathe = useRef(new Animated.Value(0)).current
  const zero = useRef(new Animated.Value(0)).current
  const [frame, setFrame] = useState(0)
  const [seg, setSeg] = useState<{ walking: boolean; from: number; to: number }>({ walking: false, from: clamped, to: clamped })
  const [celebrate, setCelebrate] = useState(-1)
  const [toast, setToast] = useState<string | null>(null)
  const [burst, setBurst] = useState<{ id: number; i: number; big: boolean } | null>(null)
  const prev = useRef(clamped)
  const frameTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const burstId = useRef(0)

  // One Animated height per stage row (keys has none). A node's own height sits below
  // it; the height of the row directly ABOVE a target feeds the character's position.
  const subHArrRef = useRef<Animated.Value[]>([])
  if (subHArrRef.current.length !== stages.length) {
    subHArrRef.current = stages.map(() => new Animated.Value(0))
  }
  const subHArr = subHArrRef.current
  const subsCache = useRef<Record<number, string[]>>({})
  useEffect(() => {
    if (current < stages.length && substeps.length) subsCache.current[current] = substeps
  }, [current, substeps, stages.length])

  // Idle breathing.
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      Animated.timing(breathe, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
    ]))
    loop.start()
    return () => loop.stop()
  }, [breathe])

  // Progressive sub-task reveal for the active stage (never while walking).
  useEffect(() => {
    if (seg.walking || clamped >= last) return
    const lines = subsCache.current[clamped] || []
    const vis = Math.min(subCurrent + 1, lines.length)
    const target = vis > 0 ? vis * SUB_H + SUB_PAD : 0
    Animated.timing(subHArr[clamped], { toValue: target, duration: 360, easing: Easing.out(Easing.quad), useNativeDriver: false }).start()
  }, [clamped, subCurrent, seg.walking, last, subHArr])

  // Advance: walk to the next node (previous list stays open), THEN collapse previous.
  useEffect(() => {
    if (prev.current === clamped) return
    const from = prev.current
    const to = clamped
    prev.current = to
    setSeg({ walking: true, from, to })
    charP.setValue(0); fillP.setValue(0); setFrame(0)
    if (frameTimer.current) clearInterval(frameTimer.current)
    frameTimer.current = setInterval(() => setFrame((f) => (f + 1) % FRAMES), FRAME_MS)

    Animated.parallel([
      Animated.timing(charP, { toValue: 1, duration: WALK_MS, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
      Animated.timing(fillP, { toValue: 1, duration: WALK_MS, easing: Easing.linear, useNativeDriver: false }),
    ]).start(({ finished }) => {
      if (!finished) return
      if (frameTimer.current) { clearInterval(frameTimer.current); frameTimer.current = null }
      setSeg({ walking: false, from: to, to })
      // Landed — NOW collapse the previous stage's list (the reveal effect opens the
      // new one). The character's Y tracks subHArr[from], so it rides up smoothly.
      if (from < stages.length) {
        Animated.timing(subHArr[from], { toValue: 0, duration: 380, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start()
      }
      setCelebrate(to)
      setToast(to >= last ? 'Welcome home! 🎉' : `"${stages[to]?.label}" complete!`)
      const id = ++burstId.current
      setBurst({ id, i: to, big: to >= last })
      setTimeout(() => setCelebrate((c) => (c === to ? -1 : c)), 1100)
      setTimeout(() => setToast(() => null), 2100)
      setTimeout(() => setBurst((b) => (b && b.id === id ? null : b)), 1500)
    })
  }, [clamped, charP, fillP, last, stages, subHArr])

  useEffect(() => () => { if (frameTimer.current) clearInterval(frameTimer.current) }, [])

  // Character Y: lerp between the two nodes' feet, plus the still-open row above the
  // target (subHArr[to-1]) ramped in, plus walking bob + idle breathing. Because the
  // above-row height is live, the character follows the target circle as it collapses.
  const aboveTarget = seg.to >= 1 && seg.to - 1 < subHArr.length ? subHArr[seg.to - 1] : zero
  const baseFeet = charP.interpolate({ inputRange: [0, 1], outputRange: [CONST_FEET(seg.from), CONST_FEET(seg.to)] })
  const extra = Animated.multiply(aboveTarget, charP)
  const bobY = charP.interpolate({ inputRange: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1], outputRange: [0, -BOB, 0, -BOB, 0, -BOB, 0] })
  const breatheY = breathe.interpolate({ inputRange: [0, 1], outputRange: [0, seg.walking ? 0 : -1.6] })
  const translateY = Animated.add(Animated.add(baseFeet, extra), Animated.add(bobY, breatheY))
  const shadowY = Animated.add(charP.interpolate({ inputRange: [0, 1], outputRange: [NC(seg.from) - 6, NC(seg.to) - 6] }), extra)

  const minHeight = TOP_PAD + (last + 1) * HEADER_H + 30

  // Build render lines per row from the sub-task cache.
  const linesFor = (i: number): Line[] => {
    if (i >= stages.length) return []
    const cached = subsCache.current[i] || []
    if (i < current) return cached.map((t) => ({ t, state: 'done' as const }))
    if (i === current) return cached.slice(0, subCurrent + 1).map((t, idx) => ({ t, state: (idx < subCurrent ? 'done' : 'active') as 'done' | 'active' }))
    return []
  }

  return (
    <View style={[styles.wrap, { minHeight }]}>
      {stages.map((s, i) => (
        <StageRow key={s.key} stage={s} index={i} current={current} isKeys={false}
          lines={linesFor(i)} subHVal={subHArr[i]} walking={seg.walking} from={seg.from} fillP={fillP} celebrating={celebrate === i} />
      ))}
      <StageRow key="keys" stage={{ key: 'keys', label: 'Your keys' }} index={last} current={current} isKeys
        lines={[]} subHVal={zero} walking={seg.walking} from={seg.from} fillP={fillP} celebrating={celebrate === last} />

      <Animated.View pointerEvents="none" style={[styles.shadow, { transform: [{ translateX: RAIL_CX - CHAR_W * 0.34 }, { translateY: shadowY }] }]} />
      <Animated.View pointerEvents="none" style={[styles.char, { transform: [{ translateX: RAIL_CX - HEAD_OFF }, { translateY }] }]}>
        {seg.walking ? (
          <View style={styles.spriteClip}>
            <Image source={WALK} style={{ width: CHAR_W * FRAMES, height: CHAR_H, transform: [{ translateX: -frame * CHAR_W }] }} resizeMode="stretch" fadeDuration={0} />
          </View>
        ) : (
          <Image source={STATIC} style={{ width: CHAR_W, height: CHAR_H }} resizeMode="contain" fadeDuration={0} />
        )}
      </Animated.View>

      {burst && <Confetti x={RAIL_CX} y={NC(burst.i)} big={burst.big} />}
      {toast && (
        <View pointerEvents="none" style={styles.toastWrap}><Text style={styles.toast}>{toast}</Text></View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { paddingTop: TOP_PAD, paddingBottom: spacing.md, position: 'relative' },
  row: { flexDirection: 'row', gap: 15 },

  rail: { width: RAIL_W, alignItems: 'center' },
  nodeSlot: { width: RAIL_W, height: NODE_AREA, alignItems: 'center', justifyContent: 'center' },
  connector: { width: 3, flex: 1, minHeight: GAP_BELOW, position: 'relative' },
  connectorBase: { ...StyleSheet.absoluteFillObject, backgroundColor: '#d3cfc4', borderRadius: 3 },
  connectorFill: { position: 'absolute', top: 0, left: 0, width: 3, backgroundColor: colors.teal600, borderRadius: 3 },

  nodeDone: { width: 44, height: 44, borderRadius: radius.full, backgroundColor: colors.teal600, alignItems: 'center', justifyContent: 'center' },
  nodeActive: { width: 44, height: 44, borderRadius: radius.full, backgroundColor: '#e6f7f4', borderWidth: 2.5, borderColor: colors.teal600 },
  nodeTodo: { width: 40, height: 40, borderRadius: radius.full, backgroundColor: colors.white, borderWidth: 2, borderColor: '#e6e9ec', alignItems: 'center', justifyContent: 'center' },
  nodeNum: { fontFamily: fonts.sansBold, fontSize: 15, color: '#aeb7c2' },
  house: { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.white, borderWidth: 2, borderColor: '#e6e9ec', alignItems: 'center', justifyContent: 'center' },
  houseDone: { backgroundColor: '#d7f2ec', borderColor: colors.teal600 },
  houseEmoji: { fontSize: 23, lineHeight: 27 },
  pulse: { position: 'absolute', width: 46, height: 46, borderRadius: radius.full, borderWidth: 2, borderColor: colors.teal600 },

  body: { flex: 1, minWidth: 0, paddingBottom: GAP_BELOW },
  bodyHead: { height: NODE_AREA, justifyContent: 'center' },
  label: { fontFamily: fonts.sansBold, fontSize: 17, letterSpacing: -0.2, lineHeight: 21 },
  subtitle: { fontFamily: fonts.sansMedium, fontSize: 13, color: '#94a3b8', marginTop: 2 },

  subWrap: { overflow: 'hidden' },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 9, height: SUB_H },
  subDone: { width: 19, height: 19, borderRadius: radius.full, backgroundColor: '#16a34a', alignItems: 'center', justifyContent: 'center' },
  spinner: { width: 19, height: 19, borderRadius: radius.full, borderWidth: 2.4, borderColor: '#e2e8f0', borderTopColor: colors.teal600 },
  subText: { flex: 1, fontFamily: fonts.sansMedium, fontSize: 13.5, color: '#475569' },
  subTextActive: { color: '#16283f' },

  shadow: { position: 'absolute', top: 0, left: 0, width: CHAR_W * 0.68, height: 10, borderRadius: radius.full, backgroundColor: 'rgba(15,40,63,0.16)', zIndex: 4 },
  char: { position: 'absolute', top: 0, left: 0, width: CHAR_W, height: CHAR_H, zIndex: 6 },
  spriteClip: { width: CHAR_W, height: CHAR_H, overflow: 'hidden' },

  toastWrap: { position: 'absolute', top: 2, left: 0, right: 0, alignItems: 'center', zIndex: 8 },
  toast: { backgroundColor: '#16283f', color: colors.white, fontFamily: fonts.sansBold, fontSize: 13, paddingHorizontal: 15, paddingVertical: 9, borderRadius: radius.full, overflow: 'hidden' },
})
