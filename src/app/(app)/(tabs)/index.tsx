import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { Picker } from '@react-native-picker/picker'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { Button } from '../../../components/Button'
import { ListingCard } from '../../../components/ListingCard'
import { useJourney } from '../../../journey/useJourney'
import { LISTINGS } from '../../../lib/listings'
import { card, cardShadow, colors, fonts, radius, spacing, type } from '../../../theme/tokens'

const HERO_IMG =
  'https://images.unsplash.com/photo-1535498730771-e735b998cd64?auto=format&fit=crop&w=1900&q=80'

const CHIPS: { label: string; params: Record<string, string> }[] = [
  { label: 'Brickell', params: { area: 'Brickell' } },
  { label: 'Under $500k', params: { max: '490000' } },
  { label: '2+ beds', params: { beds: '2' } },
]

export default function HomeTab() {
  const { mode } = useJourney()
  const router = useRouter()

  const [price, setPrice] = useState('')
  const [beds, setBeds] = useState('')

  const goSearch = () => {
    const params: Record<string, string> = {}
    if (price) params.max = price
    if (beds) params.beds = beds
    router.push({ pathname: '/search', params })
  }

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* An active transaction is running — one tap back to the trip screen. */}
        {mode === 'transaction' ? (
          <Pressable onPress={() => router.push('/journey')} style={({ pressed }) => [styles.resume, pressed && styles.resumePressed]}>
            <Ionicons name="pulse" size={16} color={colors.teal600} />
            <Text style={styles.resumeText}>Your purchase is in progress</Text>
            <Text style={styles.resumeLink}>View →</Text>
          </Pressable>
        ) : null}

        {/* hero — "set your destination" */}
        <View style={styles.hero}>
          <Image source={{ uri: HERO_IMG }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
          <LinearGradient
            colors={['rgba(7,26,46,0.4)', 'rgba(7,26,46,0.6)', 'rgba(7,26,46,0.92)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroContent}>
            <Text style={styles.eyebrow}>MIAMI-DADE, FLORIDA</Text>
            <Text style={styles.heading}>
              Where do you want to{'\n'}
              <Text style={styles.headingItalic}>buy?</Text>
            </Text>
            <Text style={styles.subtitle}>
              Pick the property you want. We take it from there — financing, documents and the professionals — all the way to your title deed.
            </Text>

            {/* search bar */}
            <View style={styles.searchCard}>
              <View style={styles.locationBox}>
                <Ionicons name="location-outline" size={16} color={colors.teal600} />
                <Text style={styles.locationText}>Miami-Dade, FL</Text>
              </View>
              <View style={styles.filterRow}>
                <View style={styles.pickerBox}>
                  <Picker selectedValue={price} onValueChange={setPrice} style={styles.picker} dropdownIconColor={colors.inkFaint} mode="dropdown">
                    <Picker.Item label="Any price" value="" />
                    <Picker.Item label="Up to $420k" value="420000" />
                    <Picker.Item label="Up to $490k" value="490000" />
                    <Picker.Item label="Up to $600k" value="600000" />
                  </Picker>
                </View>
                <View style={styles.pickerBox}>
                  <Picker selectedValue={beds} onValueChange={setBeds} style={styles.picker} dropdownIconColor={colors.inkFaint} mode="dropdown">
                    <Picker.Item label="Any beds" value="" />
                    <Picker.Item label="1+ beds" value="1" />
                    <Picker.Item label="2+ beds" value="2" />
                    <Picker.Item label="3+ beds" value="3" />
                  </Picker>
                </View>
              </View>
              <Button onPress={goSearch} fullWidth>Find a property</Button>
            </View>

            {/* chips */}
            <View style={styles.chips}>
              {CHIPS.map((c) => (
                <Pressable
                  key={c.label}
                  onPress={() => router.push({ pathname: '/search', params: c.params })}
                  style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
                >
                  <Text style={styles.chipText}>{c.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        {/* plain, unranked list of available properties */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Available properties</Text>
          <Text style={styles.sectionSub}>{LISTINGS.length} properties in Miami-Dade</Text>

          <View style={styles.list}>
            {LISTINGS.map((l) => (
              <View key={l.id} style={styles.gridItem}>
                <ListingCard listing={l} />
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  scroll: { paddingBottom: 96 },

  resume: {
    ...card, ...cardShadow, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    marginHorizontal: spacing.xl, marginTop: spacing.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  resumePressed: { opacity: 0.9 },
  resumeText: { flex: 1, fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  resumeLink: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.teal600 },

  hero: { overflow: 'hidden' },
  heroContent: { paddingHorizontal: spacing.xl, paddingTop: 56, paddingBottom: spacing['2xl'], alignItems: 'center' },
  eyebrow: {
    fontFamily: fonts.sansBold, fontSize: 13, letterSpacing: 1.8,
    color: colors.teal, marginBottom: spacing.md,
  },
  heading: {
    fontFamily: fonts.display, fontSize: 42, lineHeight: 46,
    color: colors.white, textAlign: 'center',
  },
  headingItalic: { fontFamily: fonts.displayItalic, color: '#8fe3d8' },
  subtitle: {
    fontFamily: fonts.sans, fontSize: 16, lineHeight: 23,
    color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginTop: spacing.lg, maxWidth: 420,
  },

  searchCard: {
    alignSelf: 'stretch', backgroundColor: colors.white, borderRadius: radius['2xl'],
    padding: spacing.md, marginTop: spacing.xl, gap: spacing.sm, ...cardShadow,
  },
  locationBox: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg,
    paddingHorizontal: spacing.md, height: 46,
  },
  locationText: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  filterRow: { flexDirection: 'row', gap: spacing.sm },
  pickerBox: {
    flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg,
    height: 46, justifyContent: 'center', overflow: 'hidden',
  },
  picker: { color: colors.ink },

  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.xl },
  chip: {
    borderRadius: radius.full, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: spacing.lg, paddingVertical: 6,
  },
  chipPressed: { backgroundColor: 'rgba(255,255,255,0.2)' },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 13.5, color: colors.white },

  section: { paddingHorizontal: spacing.xl, paddingTop: spacing['4xl'], paddingBottom: spacing.xl },
  sectionTitle: { ...type.h1, fontSize: 32, lineHeight: 38 },
  sectionSub: { fontFamily: fonts.sans, fontSize: 15, color: colors.inkSoft, marginTop: 4 },

  list: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: spacing.xl },
  gridItem: { width: '48%', marginBottom: spacing.lg },
})
