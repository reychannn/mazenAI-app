import { Platform, TextStyle, ViewStyle } from 'react-native'

// north-star.html palette — exact values, ported from tailwind.config.js.
export const colors = {
  ink: '#0B2540',
  ink2: '#14324F',
  inkSoft: '#5B6B7B',
  inkFaint: '#8593A1',
  teal: '#12B3A6',
  teal600: '#0E9488',
  teal50: '#E6F6F4',
  paper: '#FBFAF7',
  surface: '#FFFFFF',
  line: '#EAE7DF',
  floodWarn: '#C77D2E',
  floodAmberBg: '#FBEFDF',
  floodAmberText: '#8A5216',
  floodOk: '#2F9E6E',
  floodGreenBg: '#E7F3EC',
  floodGreenText: '#1E6E49',
  danger: '#C0564B',
  white: '#FFFFFF',
} as const

// Font family names registered in the root layout via expo-font.
export const fonts = {
  // Fraunces — serif display, for large headings (h1/h2 on web).
  display: 'Fraunces_400Regular',
  displayMedium: 'Fraunces_500Medium',
  displaySemiBold: 'Fraunces_600SemiBold',
  displayItalic: 'Fraunces_400Regular_Italic',
  // Plus Jakarta Sans — body + UI.
  sans: 'PlusJakartaSans_400Regular',
  sansMedium: 'PlusJakartaSans_500Medium',
  sansSemiBold: 'PlusJakartaSans_600SemiBold',
  sansBold: 'PlusJakartaSans_700Bold',
  sansExtraBold: 'PlusJakartaSans_800ExtraBold',
} as const

export const radius = {
  lg: 12,
  xl: 14,
  '2xl': 18,
  '3xl': 22,
  full: 999,
} as const

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
} as const

// Single soft navy-tinted elevation (tailwind shadow-card) as an RN shadow.
export const cardShadow: ViewStyle = {
  shadowColor: '#0B2540',
  shadowOffset: { width: 0, height: 12 },
  shadowOpacity: 0.14,
  shadowRadius: 22,
  elevation: 6,
}

// The white card surface used everywhere (.card on web).
export const card: ViewStyle = {
  backgroundColor: colors.surface,
  borderWidth: 1,
  borderColor: colors.line,
  borderRadius: radius.xl,
}

// Text presets mirroring the web type scale. `tnum` = tabular figures for prices/scores.
export const type = {
  h1: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.ink, letterSpacing: -0.4 } as TextStyle,
  h2: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: colors.ink, letterSpacing: -0.3 } as TextStyle,
  h3: { fontFamily: fonts.sansSemiBold, fontSize: 17, color: colors.ink } as TextStyle,
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.ink } as TextStyle,
  bodySoft: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.inkSoft } as TextStyle,
  small: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.inkSoft } as TextStyle,
  label: { fontFamily: fonts.sansBold, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.inkSoft } as TextStyle,
  tnum: Platform.select({
    ios: { fontVariant: ['tabular-nums'] as TextStyle['fontVariant'] },
    default: {},
  }) as TextStyle,
} as const

export const theme = { colors, fonts, radius, spacing, cardShadow, card, type }
export default theme
