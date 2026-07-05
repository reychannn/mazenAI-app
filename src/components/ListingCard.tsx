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
            <Text style={styles.tagText} numberOfLines={1}>{tag}</Text>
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
        <Text style={styles.address} numberOfLines={2}>{listing.address}</Text>
        <Text style={styles.area} numberOfLines={1}>{listing.area} · Miami-Dade</Text>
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
  imageWrap: { width: '100%', aspectRatio: 4 / 3, backgroundColor: '#dfe6ea' },
  image: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4,
    borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 4,
  },
  tag: { left: 8, top: 8, maxWidth: '85%', backgroundColor: colors.white },
  tagDiamond: { color: colors.teal600, fontSize: 10 },
  tagText: { fontFamily: fonts.sansBold, fontSize: 10.5, color: colors.ink, flexShrink: 1 },
  // Bottom-left so it never collides with the top tag; Fit pill sits bottom-right.
  flood: { left: 8, bottom: 8 },
  floodText: { fontFamily: fonts.sansBold, fontSize: 10.5 },
  fit: {
    position: 'absolute', right: 8, bottom: 8, flexDirection: 'row', alignItems: 'baseline',
    backgroundColor: 'rgba(11,37,64,0.9)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4,
  },
  fitLabel: { fontFamily: fonts.sansBold, fontSize: 11, color: colors.white },
  fitScore: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.teal },
  body: { padding: 11 },
  price: { fontFamily: fonts.sansExtraBold, fontSize: 17, color: colors.ink, letterSpacing: -0.3 },
  address: { fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 17, color: colors.ink, marginTop: 3, minHeight: 34 },
  area: { fontFamily: fonts.sans, fontSize: 11.5, color: colors.inkSoft, marginTop: 1 },
  facts: {
    flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.sm, rowGap: 2, marginTop: 10, paddingTop: 10,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
  factWrap: {},
  factLabel: { fontFamily: fonts.sansMedium, fontSize: 11, color: colors.inkSoft },
  factValue: { fontFamily: fonts.sansBold, fontSize: 11, color: colors.ink },
})
