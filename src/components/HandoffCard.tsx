import { StyleSheet, Text, View } from 'react-native'
import { useJourney } from '../journey/useJourney'
import type { ProfessionalRole, StageKey } from '../lib/types'
import { Button } from './Button'
import { Pill } from './Pill'
import { card, colors, fonts, radius, spacing, type } from '../theme/tokens'

const roleLabel: Record<ProfessionalRole, string> = {
  lender: 'licensed lender',
  attorney: 'licensed attorney',
  insurance: 'licensed insurance broker',
  title: 'title company',
  inspector: 'licensed inspector',
  agent: 'licensed real estate agent',
  closing_attorney: 'closing attorney',
}

// Every regulated step routes to a licensed human. Copy stays plain, non-advisory.
export function HandoffCard({ role, stage }: { role: ProfessionalRole; stage: StageKey }) {
  const { experts, data, engageExpert } = useJourney()
  const match = experts.find((e) => e.role === role)
  const engaged = data.handoffs.find(
    (h) => h.stage_key === stage && h.professional_role === role && (h.status === 'engaged' || h.status === 'complete'),
  )

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.scale}>⚖</Text>
        <Text style={styles.title}>This step is completed with a {roleLabel[role]}.</Text>
        {engaged ? <Pill variant="good">Engaged</Pill> : null}
      </View>
      <Text style={styles.body}>
        The platform prepares your file and connects you to the right professional. It does not make
        this decision for you.
      </Text>
      {match ? (
        <View style={styles.matchRow}>
          <View style={styles.matchInfo}>
            <Text style={styles.matchName}>{match.name}</Text>
            <Text style={styles.matchMeta}>
              {match.firm} · <Text style={type.tnum}>{match.rating}</Text> ({match.reviews}) · {match.avail}
            </Text>
          </View>
          {engaged ? <Pill variant="teal">Booked</Pill> : <Button onPress={() => engageExpert(match, stage)}>Engage</Button>}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { ...card, borderLeftWidth: 4, borderLeftColor: colors.teal, padding: spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  scale: { fontSize: 16 },
  title: { flexShrink: 1, fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, marginTop: 4 },
  matchRow: {
    marginTop: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: spacing.md, backgroundColor: colors.paper, borderRadius: radius.xl, padding: spacing.md,
  },
  matchInfo: { flexShrink: 1 },
  matchName: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  matchMeta: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
})
