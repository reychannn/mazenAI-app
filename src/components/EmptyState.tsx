import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { card, colors, fonts, radius, spacing } from '../theme/tokens'

// Empty states are invitations, not mood.
export function EmptyState({
  icon, title, children, action,
}: {
  icon?: ReactNode
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <View style={styles.wrap}>
      {icon != null && (
        <View style={styles.icon}>
          <Text style={styles.iconText}>{icon}</Text>
        </View>
      )}
      <Text style={styles.title}>{title}</Text>
      {children != null && <Text style={styles.body}>{children}</Text>}
      {action != null && <View style={styles.action}>{action}</View>}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { ...card, padding: spacing['4xl'], alignItems: 'center' },
  icon: {
    width: 56, height: 56, borderRadius: radius.full,
    backgroundColor: colors.teal50, alignItems: 'center', justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  iconText: { fontSize: 24 },
  title: { fontFamily: fonts.displaySemiBold, fontSize: 18, color: colors.ink, textAlign: 'center' },
  body: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, textAlign: 'center', marginTop: spacing.sm, maxWidth: 360 },
  action: { marginTop: spacing.xl },
})
