import { StyleSheet, Text, View } from 'react-native'
import { colors, fonts, radius } from '../theme/tokens'

export type PillVariant =
  | 'neutral' | 'good' | 'attention' | 'blocking' | 'teal' | 'ink' | 'floodwarn' | 'floodok'

const bg: Record<PillVariant, string> = {
  neutral: colors.paper,
  good: colors.teal50,
  attention: '#f6ecdd',
  blocking: '#f6e2df',
  teal: colors.teal,
  ink: colors.ink,
  floodwarn: '#f6ecdd',
  floodok: '#e4f2ea',
}

const fg: Record<PillVariant, string> = {
  neutral: colors.inkSoft,
  good: colors.teal600,
  attention: '#9a6320',
  blocking: '#a1443a',
  teal: colors.ink,
  ink: colors.white,
  floodwarn: colors.floodWarn,
  floodok: colors.floodOk,
}

export function Pill({ variant = 'neutral', children }: { variant?: PillVariant; children: React.ReactNode }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg[variant] }, variant === 'neutral' && styles.bordered]}>
      <Text style={[styles.text, { color: fg[variant] }]}>{children}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  bordered: { borderWidth: 1, borderColor: colors.line },
  text: { fontFamily: fonts.sansSemiBold, fontSize: 12 },
})
