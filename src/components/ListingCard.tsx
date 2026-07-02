import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import type { Listing } from '../lib/listings'
import { floodIsHigh } from '../lib/listings'
import { money } from '../lib/api'
import { computeFit } from '../lib/fit'
import type { Profile } from '../lib/types'
import { card, cardShadow, colors, fonts, radius, spacing, type } from '../theme/tokens'

// Listing card, north-star language: photo with corner tag, flood badge, dark Fit
// pill, then a clean price / address / facts body. Full-width single column on mobile.
export function ListingCard({ listing, profile, tag }: { listing: Listing; profile: Profile | null; tag?: string }) {
  const router = useRouter()
  const fit = computeFit(profile, listing)
  const high = floodIsHigh(listing.flood_zone)

  return (
    <Pressable
      onPress={() => router.push(`/property/${listing.id}`)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.imageWrap}>
        <Image source={{ uri: listing.img }} style={styles.image} contentFit="cover" transition={200} />
        {tag ? (
          <View style={[styles.badge, styles.tag]}>
            <Text style={styles.tagDiamond}>◆</Text>
            <Text style={styles.tagText}>{tag}</Text>
          </View>
        ) : null}
        <View style={[styles.badge, styles.flood, { backgroundColor: high ? colors.floodAmberBg : colors.floodGreenBg }]}>
          <Text style={[styles.floodText, { color: high ? colors.floodAmberText : colors.floodGreenText }]}>
            {high ? `Flood ${listing.flood_zone}` : 'Low flood'}
          </Text>
        </View>
        {fit ? (
          <View style={styles.fit}>
            <Text style={styles.fitLabel}>Fit </Text>
            <Text style={[styles.fitScore, type.tnum]}>{fit.score}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={[styles.price, type.tnum]}>{money(listing.price)}</Text>
        <Text style={styles.address}>{listing.address}</Text>
        <Text style={styles.area}>{listing.area} · Miami-Dade</Text>
        <View style={styles.facts}>
          <Fact label="Beds" value={listing.beds === 0 ? 'Studio' : String(listing.beds)} />
          <Fact label="Baths" value={String(listing.baths)} />
          <Fact label="Sq ft" value={listing.sqft.toLocaleString()} />
        </View>
      </View>
    </Pressable>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <Text style={styles.factWrap}>
      <Text style={styles.factLabel}>{label} </Text>
      <Text style={[styles.factValue, type.tnum]}>{value}</Text>
    </Text>
  )
}

const styles = StyleSheet.create({
  card: { ...card, ...cardShadow, overflow: 'hidden' },
  pressed: { opacity: 0.92 },
  imageWrap: { width: '100%', aspectRatio: 16 / 11, backgroundColor: '#dfe6ea' },
  image: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: radius.full, paddingHorizontal: 12, paddingVertical: 6,
  },
  tag: { left: 12, top: 12, backgroundColor: colors.white },
  tagDiamond: { color: colors.teal600, fontSize: 12 },
  tagText: { fontFamily: fonts.sansBold, fontSize: 12, color: colors.ink },
  flood: { right: 12, top: 12 },
  floodText: { fontFamily: fonts.sansBold, fontSize: 12 },
  fit: {
    position: 'absolute', right: 12, bottom: 12, flexDirection: 'row', alignItems: 'baseline',
    backgroundColor: 'rgba(11,37,64,0.9)', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6,
  },
  fitLabel: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.white },
  fitScore: { fontFamily: fonts.sansBold, fontSize: 16, color: colors.teal },
  body: { padding: 18 },
  price: { fontFamily: fonts.sansExtraBold, fontSize: 22, color: colors.ink, letterSpacing: -0.3 },
  address: { fontFamily: fonts.sansSemiBold, fontSize: 15.5, color: colors.ink, marginTop: 4 },
  area: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft, marginTop: 2 },
  facts: {
    flexDirection: 'row', gap: spacing.lg, marginTop: 14, paddingTop: 14,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
  factWrap: {},
  factLabel: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.inkSoft },
  factValue: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.ink },
})
