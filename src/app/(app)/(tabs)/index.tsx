import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { Picker } from '@react-native-picker/picker'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Button } from '../../../components/Button'
import { ListingCard } from '../../../components/ListingCard'
import { StepTracker } from '../../../components/StepTracker'
import { ProfileCoachPopup, ProfileBanner } from '../../../components/ProfileNudge'
import { useAuth } from '../../../auth/AuthProvider'
import { useJourney } from '../../../journey/useJourney'
import { profileComplete } from '../../../journey/requirements'
import { LISTINGS, type Listing } from '../../../lib/listings'
import { computeFit } from '../../../lib/fit'
import type { Profile } from '../../../lib/types'
import { card, cardShadow, colors, fonts, radius, spacing, type } from '../../../theme/tokens'

const HERO_IMG =
  'https://images.unsplash.com/photo-1535498730771-e735b998cd64?auto=format&fit=crop&w=1900&q=80'

function sortByFit(items: Listing[], profile: Profile | null): Listing[] {
  return items.slice().sort((a, b) => (computeFit(profile, b)?.score ?? 0) - (computeFit(profile, a)?.score ?? 0))
}

// Signature tags for the top few cards (north-star: Best fit / Newer build / Best value).
function tagsFor(items: Listing[]): Record<string, string> {
  const t: Record<string, string> = {}
  if (items[0]) t[items[0].id] = 'Best fit'
  const newest = items.filter((l) => !t[l.id]).sort((a, b) => b.year_built - a.year_built)[0]
  if (newest) t[newest.id] = 'Newer build'
  const value = items.filter((l) => !t[l.id]).sort((a, b) => a.price - b.price)[0]
  if (value) t[value.id] = 'Best value'
  return t
}

const CHIPS: { label: string; params: Record<string, string> }[] = [
  { label: 'Condos in Brickell', params: { area: 'Brickell' } },
  { label: 'Low flood risk', params: { flood: 'low' } },
  { label: 'Under $500k', params: { max: '490000' } },
  { label: '2+ beds', params: { beds: '2' } },
]

export default function HomeTab() {
  const { data } = useJourney()
  const { session } = useAuth()
  const router = useRouter()
  const profile = data.profile
  const hasProfile = profileComplete(profile)

  const [price, setPrice] = useState('')
  const [beds, setBeds] = useState('')

  // Profile nudge: a coach popup pointing at the profile icon until the buyer acts,
  // then a persistent top banner while their profile is still incomplete.
  const uid = session?.user.id
  const [coachDismissed, setCoachDismissed] = useState<boolean | null>(null)
  useEffect(() => {
    if (!uid) return
    let active = true
    AsyncStorage.getItem(`profileCoachDismissed:${uid}`).then((v) => { if (active) setCoachDismissed(v === '1') })
    return () => { active = false }
  }, [uid])
  const dismissCoach = () => {
    setCoachDismissed(true)
    if (uid) void AsyncStorage.setItem(`profileCoachDismissed:${uid}`, '1')
  }
  const goProfile = () => { dismissCoach(); router.push('/profile') }
  const showCoach = !hasProfile && coachDismissed === false
  const showBanner = !hasProfile && coachDismissed === true

  const sorted = useMemo(() => sortByFit(LISTINGS, profile), [profile])
  const shown = sorted.slice(0, 6)
  const tags = useMemo(() => tagsFor(sorted), [sorted])

  const goSearch = () => {
    const params: Record<string, string> = {}
    if (price) params.max = price
    if (beds) params.beds = beds
    router.push({ pathname: '/search', params })
  }

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {showBanner ? <ProfileBanner onPress={goProfile} /> : null}

        {/* hero */}
        <View style={styles.hero}>
          <Image source={{ uri: HERO_IMG }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
          <LinearGradient
            colors={['rgba(7,26,46,0.4)', 'rgba(7,26,46,0.6)', 'rgba(7,26,46,0.92)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroContent}>
            <Text style={styles.eyebrow}>MIAMI-DADE, FLORIDA</Text>
            <Text style={styles.heading}>
              Find a home you can{'\n'}
              <Text style={styles.headingItalic}>actually close on.</Text>
            </Text>
            <Text style={styles.subtitle}>
              Homes matched to your situation, flood risk and financing up front. See your real fit before you fall in love.
            </Text>

            {/* search bar - compact */}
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
              <Button onPress={goSearch} fullWidth>Search</Button>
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

        {/* journey progress tracker */}
        <View style={styles.trackerSection}>
          <StepTracker />
        </View>

        {/* listings */}
        <View style={styles.section}>
          {hasProfile ? <Text style={styles.matchedEyebrow}>MATCHED TO YOUR PROFILE</Text> : null}
          <Text style={styles.sectionTitle}>Homes for you</Text>
          <Text style={styles.sectionSub}>
            {shown.length} of {LISTINGS.length} matches in Miami-Dade{hasProfile ? ', sorted by fit' : ''}
          </Text>

          {!hasProfile ? (
            <Pressable
              onPress={() => router.push('/profile')}
              style={({ pressed }) => [styles.profilePrompt, pressed && styles.profilePromptPressed]}
            >
              <Text style={styles.profilePromptText}>Complete your profile to see your Fit score on every home.</Text>
              <Text style={styles.profilePromptLink}>Build profile →</Text>
            </Pressable>
          ) : null}

          <View style={styles.list}>
            {shown.map((l) => (
              <View key={l.id} style={styles.gridItem}>
                <ListingCard listing={l} profile={profile} tag={tags[l.id]} />
              </View>
            ))}
          </View>
        </View>

      </ScrollView>

      {showCoach ? <ProfileCoachPopup onFill={goProfile} onDismiss={dismissCoach} /> : null}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  scroll: { paddingBottom: 96 },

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
  matchedEyebrow: { fontFamily: fonts.sansBold, fontSize: 12.5, letterSpacing: 1.5, color: colors.teal600, marginBottom: spacing.sm },
  sectionTitle: { ...type.h1, fontSize: 32, lineHeight: 38 },
  sectionSub: { fontFamily: fonts.sans, fontSize: 15, color: colors.inkSoft, marginTop: 4 },

  profilePrompt: {
    ...card, marginTop: spacing.xl, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    backgroundColor: colors.surface,
  },
  profilePromptPressed: { backgroundColor: colors.paper },
  profilePromptText: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft },
  profilePromptLink: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.teal600, marginTop: 4 },

  list: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: spacing.xl },
  gridItem: { width: '48%', marginBottom: spacing.lg },

  trackerSection: { paddingHorizontal: spacing.xl, marginTop: spacing['2xl'] },
})
