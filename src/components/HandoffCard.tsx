import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useJourney } from '../journey/useJourney'
import type { ProfessionalRole, StageKey } from '../lib/types'
import { resolveProfessional, ROLE_LABEL } from '../lib/professionals'
import { Button } from './Button'
import { Pill } from './Pill'
import { ScheduleModal } from './ScheduleModal'
import { card, colors, fonts, radius, spacing, type } from '../theme/tokens'

const roleSentence: Record<ProfessionalRole, string> = {
  lender: 'licensed lender',
  attorney: 'licensed attorney',
  insurance: 'licensed insurance broker',
  title: 'title company',
  inspector: 'licensed inspector',
  agent: 'licensed real estate agent',
  closing_attorney: 'closing attorney',
}

// Which journey step a handoff belongs to, so "choose a different professional" can
// return there after picking.
const STAGE_TO_STEP: Partial<Record<StageKey, string>> = {
  financing: 'financing', offer: 'offer', contract: 'contract', closing: 'close', gaps: 'gaps', experts: 'gaps',
}

// Every regulated step routes to a licensed human. We surface the buyer's primary
// (or a recommended pick), with an option to browse the full directory and choose.
export function HandoffCard({ role, stage }: { role: ProfessionalRole; stage: StageKey }) {
  const { experts, data, engageExpert, primaryExperts } = useJourney()
  const router = useRouter()
  const [scheduling, setScheduling] = useState(false)
  const { expert: match, isPrimary } = resolveProfessional(experts, primaryExperts, role)
  const engaged = data.handoffs.find(
    (h) => h.stage_key === stage && h.professional_role === role && (h.status === 'engaged' || h.status === 'complete'),
  )
  const fromStep = STAGE_TO_STEP[stage]
  const browse = () => router.push(`/professionals?role=${role}${fromStep ? `&from=${fromStep}` : ''}` as never)

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.scale}>⚖</Text>
        <Text style={styles.title}>This step is completed with a {roleSentence[role]}.</Text>
        {engaged ? <Pill variant="good">Engaged</Pill> : null}
      </View>
      <Text style={styles.body}>
        The platform prepares your file and connects you to the right professional. It does not make
        this decision for you.
      </Text>

      {match ? (
        <>
          <View style={styles.matchRow}>
            <View style={styles.matchInfo}>
              <View style={styles.matchNameRow}>
                <Text style={styles.matchName}>{match.name}</Text>
                {!engaged ? (
                  <Pill variant={isPrimary ? 'teal' : 'good'}>{isPrimary ? 'Your primary' : 'Recommended'}</Pill>
                ) : null}
              </View>
              <Text style={styles.matchMeta}>
                {match.firm} · <Text style={type.tnum}>{match.rating}</Text> ({match.reviews}) · {match.avail}
              </Text>
            </View>
            {engaged ? <Pill variant="teal">Booked</Pill> : <Button onPress={() => setScheduling(true)}>Engage</Button>}
          </View>
          {engaged?.scheduled_at ? (
            <Text style={styles.scheduled}>
              {engaged.scheduled_type === 'meeting' ? 'Meeting' : 'Call'} booked · {engaged.scheduled_at}
            </Text>
          ) : null}
          {!engaged ? (
            <Pressable onPress={browse} style={styles.chooseLink}>
              <Text style={styles.chooseText}>Choose a different {ROLE_LABEL[role].toLowerCase()} →</Text>
            </Pressable>
          ) : null}
          <ScheduleModal
            visible={scheduling}
            title={`Schedule with ${match.name}`}
            subtitle={match.firm ?? ROLE_LABEL[role]}
            onClose={() => setScheduling(false)}
            onConfirm={(s) => engageExpert(match, stage, s)}
          />
        </>
      ) : (
        <Pressable onPress={browse} style={styles.chooseLink}>
          <Text style={styles.chooseText}>Browse {ROLE_LABEL[role].toLowerCase()}s →</Text>
        </Pressable>
      )}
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
  matchNameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  matchName: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  matchMeta: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  scheduled: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.teal600, marginTop: spacing.md },
  chooseLink: { marginTop: spacing.md, alignSelf: 'flex-start' },
  chooseText: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.teal600 },
})
