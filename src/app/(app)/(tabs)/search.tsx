import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, TextInput, View } from 'react-native'
import { Picker } from '@react-native-picker/picker'
import { useLocalSearchParams } from 'expo-router'
import { Screen, PageHeader } from '../../../components/Screen'
import { ListingCard } from '../../../components/ListingCard'
import { EmptyState } from '../../../components/EmptyState'
import { LISTINGS } from '../../../lib/listings'
import { colors, fonts, radius, spacing } from '../../../theme/tokens'

export default function SearchTab() {
  // Filters can arrive from the Home hero (Search button) or a Home chip.
  const params = useLocalSearchParams<{ q?: string; max?: string; beds?: string; area?: string; flood?: string }>()
  const [q, setQ] = useState(params.q ?? '')
  const [beds, setBeds] = useState(params.beds ?? '')
  const [max, setMax] = useState(params.max ?? '')
  const [flood, setFlood] = useState(params.flood ?? '')
  const [area, setArea] = useState(params.area ?? '')

  // Re-apply whenever we arrive with a new set of params (Search is a persistent tab).
  useEffect(() => {
    setQ(params.q ?? '')
    setBeds(params.beds ?? '')
    setMax(params.max ?? '')
    setFlood(params.flood ?? '')
    setArea(params.area ?? '')
  }, [params.q, params.max, params.beds, params.flood, params.area])

  const results = useMemo(() => {
    let items = LISTINGS.slice()
    if (q) {
      const t = q.toLowerCase()
      items = items.filter((l) => l.address.toLowerCase().includes(t) || l.area.toLowerCase().includes(t))
    }
    if (area) items = items.filter((l) => l.area.toLowerCase().includes(area.toLowerCase()))
    if (max) items = items.filter((l) => l.price <= Number(max))
    if (beds) items = items.filter((l) => l.beds >= Number(beds))
    if (flood === 'low') items = items.filter((l) => !/^A|^V/.test(l.flood_zone.toUpperCase()))
    return items
  }, [q, area, max, beds, flood])

  return (
    <Screen>
      <PageHeader title="Find a property" subtitle={`${results.length} properties in Miami-Dade`} />

      <View style={styles.filters}>
        <TextInput
          style={styles.input}
          placeholder="Search area or address"
          placeholderTextColor={colors.inkFaint}
          value={q}
          onChangeText={setQ}
        />
        <View style={styles.pickerBox}>
          <Picker selectedValue={beds} onValueChange={setBeds} style={styles.picker}>
            <Picker.Item label="Any beds" value="" />
            <Picker.Item label="1+ bed" value="1" />
            <Picker.Item label="2+ beds" value="2" />
            <Picker.Item label="3+ beds" value="3" />
          </Picker>
        </View>
        <View style={styles.pickerBox}>
          <Picker selectedValue={max} onValueChange={setMax} style={styles.picker}>
            <Picker.Item label="Any price" value="" />
            <Picker.Item label="Under $420k" value="420000" />
            <Picker.Item label="Under $490k" value="490000" />
            <Picker.Item label="Under $600k" value="600000" />
          </Picker>
        </View>
        <View style={styles.pickerBox}>
          <Picker selectedValue={flood} onValueChange={setFlood} style={styles.picker}>
            <Picker.Item label="Any flood" value="" />
            <Picker.Item label="Low flood only" value="low" />
          </Picker>
        </View>
      </View>

      {results.length === 0 ? (
        <EmptyState icon="🔍" title="No properties match these filters">
          Try widening the price or area.
        </EmptyState>
      ) : (
        <View style={styles.list}>
          {results.map((l) => (
            <View key={l.id} style={styles.gridItem}>
              <ListingCard listing={l} />
            </View>
          ))}
        </View>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  filters: {
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface,
    borderRadius: radius.xl, padding: spacing.sm, gap: spacing.sm, marginBottom: spacing['2xl'],
  },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg,
    paddingHorizontal: spacing.md, paddingVertical: 10,
    fontFamily: fonts.sans, fontSize: 14, color: colors.ink,
  },
  pickerBox: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg },
  picker: { color: colors.ink },
  list: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  gridItem: { width: '48%', marginBottom: spacing.lg },
})
