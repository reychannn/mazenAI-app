import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { PageHeader, Screen } from '../../components/Screen'
import { Button } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { useJourney } from '../../journey/useJourney'
import { listingById } from '../../lib/listings'
import { requiredDocuments } from '../../lib/autopilot'
import type { PropertyRow } from '../../lib/types'
import { card, cardShadow, colors, fonts, radius, spacing } from '../../theme/tokens'

// Collect every document the platform needs from the buyer ONCE, up front — before
// the autonomous run. After this, the user is asked for nothing else; the agents
// take the file the rest of the way. (Attach is simulated for the POC.)
export default function DocumentsIntake() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { data, selectListing, runAutonomous } = useJourney()
  const listing = id ? listingById(id) : undefined
  const [provided, setProvided] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)

  const docs = useMemo(() => {
    const propLike = listing
      ? ({ price: listing.price, type: listing.type, flood_sfha: listing.flood_sfha } as unknown as PropertyRow)
      : null
    return requiredDocuments(data.profile, propLike)
  }, [listing?.id, data.profile])

  if (!listing) {
    return (
      <Screen>
        <PageHeader title="Documents" />
        <EmptyState icon="🗂️" title="No property selected"
          action={<Button onPress={() => router.push('/')}>Back to properties</Button>} />
      </Screen>
    )
  }

  const allProvided = docs.every((d) => provided[d.key])
  const provideAll = () => setProvided(Object.fromEntries(docs.map((d) => [d.key, true])))
  const toggle = (k: string) => setProvided((p) => ({ ...p, [k]: !p[k] }))

  const start = async () => {
    setBusy(true)
    await selectListing(listing)
    setBusy(false)
    router.replace('/journey')
    void runAutonomous(docs.map((d) => ({ key: d.key, label: d.label })))
  }

  return (
    <Screen>
      <Pressable onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backText}>← Back</Text>
      </Pressable>

      <PageHeader
        title="Your documents"
        subtitle="Add these once and we handle the rest — you won’t be asked again."
      />

      <View style={styles.property}>
        <Ionicons name="home-outline" size={16} color={colors.teal600} />
        <Text style={styles.propertyText} numberOfLines={1}>{listing.address}</Text>
      </View>

      <View style={styles.stack}>
        {docs.map((d) => {
          const done = !!provided[d.key]
          return (
            <Pressable key={d.key} onPress={() => toggle(d.key)}
              style={({ pressed }) => [styles.doc, pressed && { opacity: 0.9 }]}>
              <View style={[styles.check, done && styles.checkOn]}>
                {done ? <Ionicons name="checkmark" size={15} color={colors.white} /> : null}
              </View>
              <View style={styles.docInfo}>
                <Text style={styles.docLabel}>{d.label}</Text>
                {d.hint ? <Text style={styles.docHint}>{d.hint}</Text> : null}
              </View>
              <Text style={[styles.attach, done && styles.attached]}>{done ? 'Added' : 'Attach'}</Text>
            </Pressable>
          )
        })}
      </View>

      <Pressable onPress={provideAll} style={styles.provideAll}>
        <Text style={styles.provideAllText}>Attach all (demo)</Text>
      </Pressable>

      <View style={styles.cta}>
        <Button fullWidth onPress={start} disabled={!allProvided || busy}>
          {busy ? 'Starting…' : 'Start my purchase'}
        </Button>
        <Text style={styles.caption}>
          {allProvided ? 'We’ll take it from here — all the way to your title deed.' : 'Add every document to continue.'}
        </Text>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  back: { marginBottom: spacing.md },
  backText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.inkSoft },
  property: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.teal50,
    borderRadius: radius.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, marginBottom: spacing.xl,
  },
  propertyText: { flex: 1, fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  stack: { gap: spacing.sm },
  doc: { ...card, ...cardShadow, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  check: {
    width: 26, height: 26, borderRadius: radius.full, borderWidth: 1.5, borderColor: colors.line,
    alignItems: 'center', justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.teal600, borderColor: colors.teal600 },
  docInfo: { flex: 1 },
  docLabel: { fontFamily: fonts.sansSemiBold, fontSize: 14.5, color: colors.ink },
  docHint: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkFaint, marginTop: 1 },
  attach: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.teal600 },
  attached: { color: colors.inkFaint },
  provideAll: { alignSelf: 'center', paddingVertical: spacing.lg },
  provideAllText: { fontFamily: fonts.sansSemiBold, fontSize: 13.5, color: colors.inkSoft, textDecorationLine: 'underline' },
  cta: { marginTop: spacing.md, gap: spacing.sm },
  caption: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkFaint, textAlign: 'center' },
})
