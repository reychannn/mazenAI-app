import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Image } from 'expo-image'
import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useJourney } from '../../../journey/useJourney'
import { PageHeader, Screen } from '../../../components/Screen'
import { EmptyState } from '../../../components/EmptyState'
import { Button } from '../../../components/Button'
import { FinanceCard } from '../../../components/FinanceCard'
import { PropertyIntel } from '../../../components/PropertyIntel'
import { listingById } from '../../../lib/listings'
import { money } from '../../../lib/api'
import { estimateFinance, hasAgentApi, lookupProperty } from '../../../lib/agentApi'
import { buildMockPlan } from '../../../lib/autopilot'
import type { FinanceEstimate, LookupResult, PropertyIntelligence, PropertyRow } from '../../../lib/types'
import { card, cardShadow, colors, fonts, radius, spacing, type } from '../../../theme/tokens'

// The Uber "confirm your ride" screen. It shows the destination (the property) plus
// the full picture the client wants surfaced — cost & affordability and the county
// property intelligence — and the two headline numbers (closing cost + time to
// deed). Tapping Start moves to document collection, then the agents do everything.
export default function PropertyDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { data, experts, mode } = useJourney()
  const listing = id ? listingById(id) : undefined

  const [est, setEst] = useState<FinanceEstimate | undefined>()
  const [estLoading, setEstLoading] = useState(false)
  const [estError, setEstError] = useState<string | undefined>()
  const [intel, setIntel] = useState<PropertyIntelligence | undefined>()
  const [intelLoading, setIntelLoading] = useState(false)
  const [intelError, setIntelError] = useState<string | undefined>()

  // Local mock gives an instant timeline + a closing-cost fallback before the live
  // cost model responds.
  const preview = useMemo(() => {
    if (!listing) return null
    const propLike = {
      price: listing.price, type: listing.type, hoa: listing.hoa,
      flood_sfha: listing.flood_sfha, address: listing.address,
    } as unknown as PropertyRow
    return buildMockPlan(data.profile, propLike, experts)
  }, [listing?.id, data.profile, experts])

  useEffect(() => {
    if (!listing || !hasAgentApi) return
    let cancelled = false

    setEstLoading(true); setEstError(undefined)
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
      setIntelLoading(true); setIntelError(undefined)
      lookupProperty(`${listing.address}, ${listing.city}, FL ${listing.zip}`)
        .then((r) => !cancelled && setIntel(r.intelligence))
        .catch((e) => !cancelled && setIntelError((e as Error).message))
        .finally(() => !cancelled && setIntelLoading(false))
    }
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing?.address])

  if (!listing) {
    return (
      <Screen>
        <PageHeader title="Property not found" />
        <EmptyState
          icon="🏙️"
          title="That property is not available"
          action={<Button onPress={() => router.push('/')}>Back to properties</Button>}
        />
      </Screen>
    )
  }

  const alreadySelected = mode === 'transaction' && data.property?.address === listing.address
  const closingCost = est?.cash_to_close?.total ?? preview?.closing_cost ?? null
  const weeks = preview ? Math.max(1, Math.round(preview.timeline_days / 7)) : null

  return (
    <Screen>
      <Pressable onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backText}>← Back</Text>
      </Pressable>

      <View style={styles.card}>
        <View style={styles.imageWrap}>
          <Image source={{ uri: listing.img }} style={styles.image} contentFit="cover" transition={200} />
        </View>

        <View style={styles.body}>
          <View style={styles.headRow}>
            <View style={styles.headText}>
              <Text style={styles.address}>{listing.address}</Text>
              <Text style={styles.area}>{listing.area} · {listing.city}, FL {listing.zip}</Text>
            </View>
            <Text style={[styles.price, type.tnum]}>{money(listing.price)}</Text>
          </View>

          <View style={styles.factGrid}>
            <Fact label="Beds" value={listing.beds === 0 ? 'Studio' : String(listing.beds)} />
            <Fact label="Baths" value={String(listing.baths)} />
            <Fact label="Sq ft" value={listing.sqft.toLocaleString()} />
            <Fact label="Type" value={listing.type} />
          </View>

          {/* The two headline numbers — like Uber's fare + ETA. */}
          <View style={styles.estimate}>
            <View style={styles.estRow}>
              <View style={styles.estCol}>
                <Text style={styles.estLabel}>Estimated closing cost</Text>
                <Text style={[styles.estValue, type.tnum]}>{closingCost != null ? money(Math.round(closingCost)) : '—'}</Text>
              </View>
              <View style={styles.estDivider} />
              <View style={styles.estCol}>
                <Text style={styles.estLabel}>Estimated time to deed</Text>
                <Text style={[styles.estValue, type.tnum]}>{weeks != null ? `~${weeks} wks` : '—'}</Text>
              </View>
            </View>
            <View style={styles.handledRow}>
              <Ionicons name="sparkles-outline" size={15} color={colors.teal600} />
              <Text style={styles.handledText}>Financing, documents and every professional are handled for you.</Text>
            </View>
          </View>

          {/* Full picture for the buyer to review before starting. */}
          {hasAgentApi ? <FinanceCard est={est} loading={estLoading && !est} error={estError} /> : null}
          {hasAgentApi ? <PropertyIntel intel={intel} loading={intelLoading && !intel} error={intelError} /> : null}

          <View style={styles.cta}>
            {alreadySelected ? (
              <Button onPress={() => router.push('/journey')}>View progress →</Button>
            ) : (
              <>
                <Button onPress={() => router.push(`/documents-intake?id=${listing.id}` as never)}>Start</Button>
                <Text style={styles.caption}>Next we’ll collect your documents, then take it to your title deed.</Text>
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

  estimate: {
    marginTop: spacing['2xl'], borderWidth: 1, borderColor: colors.teal, backgroundColor: colors.teal50,
    borderRadius: radius.xl, padding: spacing.lg,
  },
  estRow: { flexDirection: 'row', alignItems: 'stretch' },
  estCol: { flex: 1 },
  estDivider: { width: 1, backgroundColor: colors.line, marginHorizontal: spacing.lg },
  estLabel: { fontFamily: fonts.sansBold, fontSize: 10.5, letterSpacing: 0.4, textTransform: 'uppercase', color: colors.teal600 },
  estValue: { fontFamily: fonts.sansExtraBold, fontSize: 22, color: colors.ink, marginTop: 4 },
  handledRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.lg },
  handledText: { flex: 1, fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 17, color: colors.inkSoft },

  cta: { marginTop: spacing['2xl'], alignItems: 'flex-start', gap: spacing.sm },
  caption: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkFaint },
})
