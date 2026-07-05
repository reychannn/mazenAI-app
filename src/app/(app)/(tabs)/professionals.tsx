import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Screen, PageHeader } from '../../../components/Screen'
import { Button } from '../../../components/Button'
import { Pill } from '../../../components/Pill'
import { useJourney } from '../../../journey/useJourney'
import { ROLE_FILTERS, ROLE_LABEL } from '../../../lib/professionals'
import type { Expert, ProfessionalRole } from '../../../lib/types'
import { card, colors, fonts, radius, spacing, type } from '../../../theme/tokens'

// Directory of every licensed professional, with search + role filters. Reached from
// the nav bar to set primaries, or from a step ("Choose a different …", ?pick=1) to
// pick one and return to that step.
export default function ProfessionalsScreen() {
  const { experts, primaryExperts, setPrimaryExpert } = useJourney()
  const router = useRouter()
  const { role: roleParam, from } = useLocalSearchParams<{ role?: string; from?: string }>()

  const initialFilter = (ROLE_FILTERS.find((f) => f.key === roleParam)?.key ?? 'all') as ProfessionalRole | 'all'
  const [filter, setFilter] = useState<ProfessionalRole | 'all'>(initialFilter)
  const [q, setQ] = useState('')

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return experts.filter((e) => {
      if (filter !== 'all' && e.role !== filter) return false
      if (!needle) return true
      return `${e.name} ${e.firm ?? ''} ${ROLE_LABEL[e.role]}`.toLowerCase().includes(needle)
    })
  }, [experts, filter, q])

  const choose = (e: Expert) => {
    setPrimaryExpert(e.role, e.id)
    if (from) router.push(`/journey?focus=${from}` as never) // return to the step we came from
  }

  return (
    <Screen>
      <PageHeader
        title="Professionals"
        subtitle={
          from
            ? `Pick your ${ROLE_LABEL[roleParam as ProfessionalRole]?.toLowerCase() ?? 'professional'}, then you'll return to your step.`
            : 'Browse licensed professionals and set your primary for each role.'
        }
      />

      <View style={styles.search}>
        <Ionicons name="search-outline" size={18} color={colors.inkFaint} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search by name or firm"
          placeholderTextColor={colors.inkFaint}
          style={styles.searchInput}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {ROLE_FILTERS.map((f) => {
          const on = filter === f.key
          return (
            <Pressable key={f.key} onPress={() => setFilter(f.key)} style={[styles.chip, on && styles.chipOn]}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{f.label}</Text>
            </Pressable>
          )
        })}
      </ScrollView>

      <Text style={styles.count}>{list.length} professional{list.length === 1 ? '' : 's'}</Text>

      <View style={styles.list}>
        {list.map((e) => {
          const isPrimary = primaryExperts[e.role] === e.id
          return (
            <View key={e.id} style={styles.proCard}>
              <View style={styles.proHead}>
                <View style={styles.proHeadText}>
                  <Text style={styles.proName}>{e.name}</Text>
                  <Text style={styles.proRole}>{ROLE_LABEL[e.role]}</Text>
                </View>
                {isPrimary ? <Pill variant="teal">Primary</Pill> : e.verified ? <Pill variant="good">Verified</Pill> : null}
              </View>
              {e.firm ? <Text style={styles.proFirm}>{e.firm}</Text> : null}
              <Text style={styles.proMeta}>
                {e.rating != null ? <Text style={type.tnum}>{e.rating}</Text> : '-'}
                {e.reviews != null ? ` (${e.reviews})` : ''}
                {e.avail ? ` · ${e.avail}` : ''}
                {e.cost ? ` · ${e.cost}` : ''}
              </Text>
              {e.blurb ? <Text style={styles.proBlurb}>{e.blurb}</Text> : null}
              <View style={styles.proBtn}>
                <Button variant={isPrimary ? 'ghost' : 'primary'} onPress={() => choose(e)}>
                  {from ? 'Use for this step' : isPrimary ? 'Your primary' : 'Set as primary'}
                </Button>
              </View>
            </View>
          )
        })}
        {list.length === 0 ? <Text style={styles.empty}>No professionals match your search.</Text> : null}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg,
    paddingHorizontal: spacing.md, height: 46, backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, fontFamily: fonts.sans, fontSize: 15, color: colors.ink, paddingVertical: 0 },
  filters: { gap: spacing.sm, paddingVertical: spacing.lg },
  chip: { borderRadius: radius.full, borderWidth: 1, borderColor: colors.line, paddingHorizontal: spacing.lg, paddingVertical: 8, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.teal50, borderColor: colors.teal },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 13.5, color: colors.inkSoft },
  chipTextOn: { color: colors.teal600, fontFamily: fonts.sansSemiBold },
  count: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkFaint, marginBottom: spacing.md },
  list: { gap: spacing.lg },
  proCard: { ...card, padding: spacing.xl },
  proHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  proHeadText: { flex: 1 },
  proName: { fontFamily: fonts.sansSemiBold, fontSize: 16, color: colors.ink },
  proRole: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.teal600, marginTop: 1 },
  proFirm: { fontFamily: fonts.sansSemiBold, fontSize: 13.5, color: colors.inkSoft, marginTop: spacing.sm },
  proMeta: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft, marginTop: 4 },
  proBlurb: { fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 19, color: colors.inkSoft, marginTop: spacing.sm },
  proBtn: { marginTop: spacing.lg, alignItems: 'flex-start' },
  empty: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkFaint },
})
