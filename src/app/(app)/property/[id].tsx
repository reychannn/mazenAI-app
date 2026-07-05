import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Image } from 'expo-image'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useJourney } from '../../../journey/useJourney'
import { PageHeader, Screen } from '../../../components/Screen'
import { EmptyState } from '../../../components/EmptyState'
import { Button } from '../../../components/Button'
import { Pill } from '../../../components/Pill'
import { PropertyIntel } from '../../../components/PropertyIntel'
import { FinanceCard } from '../../../components/FinanceCard'
import { listingById, floodIsHigh } from '../../../lib/listings'
import { money } from '../../../lib/api'
import { estimateFinance, hasAgentApi, lookupProperty } from '../../../lib/agentApi'
import { computeFit } from '../../../lib/fit'
import type { FinanceEstimate, LookupResult, PropertyIntelligence } from '../../../lib/types'
import { card, cardShadow, colors, fonts, radius, spacing, type } from '../../../theme/tokens'

export default function PropertyDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { data, selectListing, mode } = useJourney()
  const listing = id ? listingById(id) : undefined
  const [busy, setBusy] = useState(false)
  const [intel, setIntel] = useState<PropertyIntelligence | undefined>()
  const [intelLoading, setIntelLoading] = useState(false)
  const [intelError, setIntelError] = useState<string | undefined>()
  const [est, setEst] = useState<FinanceEstimate | undefined>()
  const [estLoading, setEstLoading] = useState(false)
  const [estError, setEstError] = useState<string | undefined>()

  // Live county intelligence + finance numbers for whichever property is on screen.
  // Finance is fast (no LLM); the county pull is heavier, so it has its own spinner
  // and reuses the already-fetched bundle when this property is the selected one.
  useEffect(() => {
    if (!listing || !hasAgentApi) return
    let cancelled = false

    setEstLoading(true)
    setEstError(undefined)
    estimateFinance(
      { price: listing.price, type: listing.type, hoa: listing.hoa, flood_sfha: listing.flood_sfha },
      (data.profile as Record<string, unknown> | null) ?? null,
    )
      .then((r) => !cancelled && setEst(r))
      .catch((e) => !cancelled && setEstError((e as Error).message))
      .finally(() => !cancelled && setEstLoading(false))

    const cached = (data.property?.lookup_json as LookupResult | null)?.intelligence
    const isSelected = mode === 'transaction' && data.property?.address === listing.address
    if (isSelected && cached) {
      setIntel(cached)
    } else {
      setIntelLoading(true)
      setIntelError(undefined)
      lookupProperty(`${listing.address}, ${listing.city}, FL ${listing.zip}`)
        .then((r) => !cancelled && setIntel(r.intelligence))
        .catch((e) => !cancelled && setIntelError((e as Error).message))
        .finally(() => !cancelled && setIntelLoading(false))
    }

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing?.address])

  if (!listing) {
    return (
      <Screen>
        <PageHeader title="Home not found" />
        <EmptyState
          icon="🏙️"
          title="That listing is not available"
          action={<Button onPress={() => router.push('/')}>Back to homes</Button>}
        />
      </Screen>
    )
  }

  const fit = computeFit(data.profile, listing)
  const high = floodIsHigh(listing.flood_zone)
  const alreadySelected = mode === 'transaction' && data.property?.address === listing.address

  const select = async () => {
    setBusy(true)
    await selectListing(listing)
    setBusy(false)
    router.push('/journey')
  }

  return (
    <Screen>
      <Pressable onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backText}>← Back</Text>
      </Pressable>

      <View style={styles.card}>
        <View style={styles.imageWrap}>
          <Image source={{ uri: listing.img }} style={styles.image} contentFit="cover" transition={200} />
          <View style={[styles.floodBadge, { backgroundColor: high ? colors.floodWarn : colors.floodOk }]}>
            <Text style={styles.floodBadgeText}>
              {high ? `Flood zone ${listing.flood_zone}` : `Low flood · ${listing.flood_zone}`}
            </Text>
          </View>
          {fit ? (
            <View style={styles.fitBadge}>
              <Text style={styles.fitBadgeText}>Fit </Text>
              <Text style={[styles.fitBadgeText, type.tnum]}>{fit.score}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          <View style={styles.headRow}>
            <View style={styles.headText}>
              <Text style={styles.address}>{listing.address}</Text>
              <Text style={styles.area}>
                {listing.area} · {listing.city}, FL {listing.zip}
              </Text>
            </View>
            <Text style={[styles.price, type.tnum]}>{money(listing.price)}</Text>
          </View>

          <View style={styles.factGrid}>
            <Fact label="Beds" value={listing.beds === 0 ? 'Studio' : String(listing.beds)} />
            <Fact label="Baths" value={String(listing.baths)} />
            <Fact label="Sq ft" value={listing.sqft.toLocaleString()} />
            <Fact label="HOA / mo" value={money(listing.hoa)} />
            <Fact label="Year built" value={String(listing.year_built)} />
            <Fact label="Type" value={listing.type} />
            <Fact label="Flood zone" value={listing.flood_zone} />
            <Fact label="Est. flood" value={high ? 'Required' : 'Optional'} />
          </View>

          <View style={styles.fitBox}>
            <View style={styles.fitBoxHead}>
              <Text style={styles.fitBoxTitle}>Why this fits you</Text>
              {fit ? <Pill variant="teal">Fit {fit.score}</Pill> : null}
            </View>
            {fit ? (
              <View style={styles.reasons}>
                {fit.reasons.map((r, i) => (
                  <View key={i} style={styles.reasonRow}>
                    <Text style={styles.bullet}>•</Text>
                    <Text style={styles.reasonText}>{r}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.reasonText}>
                Complete your profile to see how this home fits your budget, flood tolerance, and timeline.
              </Text>
            )}
            <Text style={styles.footnote}>Factors to review with a professional, not conclusions.</Text>
          </View>

          {hasAgentApi ? <FinanceCard est={est} loading={estLoading && !est} error={estError} /> : null}
          {hasAgentApi ? (
            <PropertyIntel intel={intel} loading={intelLoading && !intel} error={intelError} />
          ) : null}

          <View style={styles.cta}>
            {alreadySelected ? (
              <Button onPress={() => router.push('/journey')}>Continue your journey →</Button>
            ) : (
              <>
                <Button onPress={select} disabled={busy}>
                  {busy ? 'Preparing your journey' : 'Select this property'}
                </Button>
                <Text style={styles.caption}>You can change this later.</Text>
              </>
            )}
          </View>
        </View>
      </View>
    </Screen>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={[styles.factValue, type.tnum]}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  back: { marginBottom: spacing.md },
  backText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.inkSoft },
  card: { ...card, ...cardShadow, overflow: 'hidden' },
  imageWrap: { width: '100%', aspectRatio: 16 / 9, backgroundColor: colors.paper },
  image: { width: '100%', height: '100%' },
  floodBadge: {
    position: 'absolute', left: spacing.lg, top: spacing.lg,
    borderRadius: radius.full, paddingHorizontal: 12, paddingVertical: 5,
  },
  floodBadgeText: { fontFamily: fonts.sansSemiBold, fontSize: 12, color: colors.white },
  fitBadge: {
    position: 'absolute', right: spacing.lg, top: spacing.lg,
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.teal, borderRadius: radius.full, paddingHorizontal: 12, paddingVertical: 5,
  },
  fitBadgeText: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.white },
  body: { padding: spacing['2xl'] },
  headRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.md },
  headText: { flexShrink: 1 },
  address: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: colors.ink },
  area: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft, marginTop: 2 },
  price: { fontFamily: fonts.sansBold, fontSize: 24, color: colors.ink },
  factGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xl },
  fact: { width: '22%', minHeight: 58, backgroundColor: colors.paper, borderRadius: radius.lg, paddingHorizontal: 8, paddingVertical: 8 },
  factLabel: { fontFamily: fonts.sansBold, fontSize: 9.5, letterSpacing: 0.4, textTransform: 'uppercase', color: colors.inkFaint },
  factValue: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.ink, marginTop: 3 },
  fitBox: {
    marginTop: spacing['2xl'], borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.paper, borderRadius: radius.lg, padding: spacing.lg,
  },
  fitBoxHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  fitBoxTitle: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.ink },
  reasons: { gap: 6 },
  reasonRow: { flexDirection: 'row', gap: spacing.sm },
  bullet: { fontFamily: fonts.sans, fontSize: 14, color: colors.teal },
  reasonText: { flex: 1, fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  footnote: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16, color: colors.inkFaint, marginTop: spacing.sm },
  cta: { marginTop: spacing['2xl'], alignItems: 'flex-start', gap: spacing.sm },
  caption: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkFaint },
})
