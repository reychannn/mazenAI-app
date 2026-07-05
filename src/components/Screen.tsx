import type { ReactNode, RefObject } from 'react'
import { ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors, fonts, spacing, type } from '../theme/tokens'

// Standard scrollable screen container. Home uses its own full-bleed layout instead.
export function Screen({
  children, edges = [], contentStyle, scroll = true, scrollRef,
}: {
  children: ReactNode
  edges?: ('top' | 'bottom' | 'left' | 'right')[]
  contentStyle?: ViewStyle
  scroll?: boolean
  scrollRef?: RefObject<ScrollView | null>
}) {
  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  )
}

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <Text style={type.h1}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right != null && <View>{right}</View>}
    </View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: 96 },
  header: {
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between',
    gap: spacing.md, marginBottom: spacing['2xl'],
  },
  headerText: { flex: 1 },
  subtitle: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft, marginTop: 6 },
})
