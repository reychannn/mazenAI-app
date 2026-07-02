import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, G } from 'react-native-svg'
import { colors, fonts, type } from '../theme/tokens'

interface RingProps {
  score: number
  band?: string
  size?: number
}

// Readiness ring — calm circular progress. react-native-svg port of the web Ring.
export function Ring({ score, band, size = 140 }: RingProps) {
  const stroke = 11
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - Math.max(0, Math.min(100, score)) / 100)
  const center = size / 2

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${center}, ${center}`}>
          <Circle cx={center} cy={center} r={r} fill="none" stroke={colors.line} strokeWidth={stroke} />
          <Circle
            cx={center} cy={center} r={r} fill="none"
            stroke={colors.teal} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={offset}
          />
        </G>
      </Svg>
      <View style={styles.center}>
        <Text style={[styles.score, type.tnum]}>{score}</Text>
        <Text style={styles.caption}>Readiness</Text>
        {band ? <Text style={styles.band}>{band}</Text> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', alignItems: 'center' },
  score: { fontFamily: fonts.sansSemiBold, fontSize: 30, color: colors.ink },
  caption: { fontFamily: fonts.sans, fontSize: 10, letterSpacing: 0.5, textTransform: 'uppercase', color: colors.inkFaint },
  band: { fontFamily: fonts.sansSemiBold, fontSize: 12, color: colors.teal600, marginTop: 2 },
})
