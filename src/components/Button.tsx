import { ActivityIndicator, Pressable, StyleSheet, Text, ViewStyle } from 'react-native'
import { colors, fonts, radius } from '../theme/tokens'
import type { ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost'

interface Props {
  variant?: Variant
  children: ReactNode
  onPress?: () => void
  disabled?: boolean
  loading?: boolean
  style?: ViewStyle
  fullWidth?: boolean
}

// Mirrors web Button: primary teal, secondary ink, ghost bordered surface.
export function Button({ variant = 'primary', children, onPress, disabled, loading, style, fullWidth }: Props) {
  const isDisabled = disabled || loading
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        variantStyles[variant],
        fullWidth && styles.fullWidth,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading && <ActivityIndicator size="small" color={variant === 'secondary' ? colors.white : colors.ink} />}
      <Text style={[styles.label, variant === 'secondary' ? styles.labelLight : styles.labelDark]}>
        {children}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.xl,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  fullWidth: { alignSelf: 'stretch' },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  label: { fontFamily: fonts.sansSemiBold, fontSize: 14 },
  labelDark: { color: colors.ink },
  labelLight: { color: colors.white },
})

const variantStyles: Record<Variant, ViewStyle> = {
  primary: { backgroundColor: colors.teal },
  secondary: { backgroundColor: colors.ink },
  ghost: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
}
