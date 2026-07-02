import { StyleSheet, Text, View } from 'react-native'
import { Screen, PageHeader } from '../../../components/Screen'
import { EmptyState } from '../../../components/EmptyState'
import { Pill } from '../../../components/Pill'
import { useJourney } from '../../../journey/useJourney'
import { card, colors, fonts, radius, spacing } from '../../../theme/tokens'

// Stub messaging surface: a thread per engaged professional (iterative_step1 §1).
export default function MessagesScreen() {
  const { data, experts } = useJourney()
  const engaged = data.handoffs.filter((h) => h.status === 'engaged' || h.status === 'complete')

  if (engaged.length === 0) {
    return (
      <Screen>
        <PageHeader title="Messages" />
        <EmptyState icon="✉" title="No messages yet">
          When you engage a professional, your conversation starts here.
        </EmptyState>
      </Screen>
    )
  }

  return (
    <Screen>
      <PageHeader title="Messages" subtitle="Your conversations with the professionals on your file." />
      <View style={styles.stack}>
        {engaged.map((h) => {
          const e = experts.find((x) => x.id === h.expert_id)
          const name = e?.name ?? h.professional_role
          return (
            <View key={h.id} style={styles.card}>
              <View style={styles.head}>
                <View style={styles.left}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{name.charAt(0)}</Text>
                  </View>
                  <View style={styles.meta}>
                    <Text style={styles.name}>{name}</Text>
                    <Text style={styles.sub}>{e?.firm} · {h.professional_role.replace('_', ' ')}</Text>
                  </View>
                </View>
                <Pill variant="good">Engaged</Pill>
              </View>
              <View style={styles.bubble}>
                <Text style={styles.bubbleText}>
                  Hi, thanks for connecting. I have your readiness file and will follow up with next steps shortly.
                </Text>
              </View>
            </View>
          )
        })}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  card: { ...card, padding: spacing.xl },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  left: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  avatar: {
    width: 36, height: 36, borderRadius: radius.full,
    backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.white },
  meta: { flex: 1 },
  name: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.ink },
  sub: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft, marginTop: 1 },
  bubble: {
    backgroundColor: colors.paper, borderRadius: radius.lg, padding: spacing.md, marginTop: spacing.md,
  },
  bubbleText: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
})
