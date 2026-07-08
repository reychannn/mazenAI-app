import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import type { Listing } from '../lib/listings'
import { money } from '../lib/api'
import { card, cardShadow, colors, fonts, radius, spacing, type } from '../theme/tokens'

// A plain "destination" card in the Uber model: photo, price, address, facts. No
// Fit score, no recommendation tag, no risk intel — the user is choosing the
// property they already want; the agents handle everything about it afterwards.
export function ListingCard({ listing }: { listing: Listing }) {
  const router = useRouter()

  return (
    <Pressable
      onPress={() => router.push(`/property/${listing.id}`)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.imageWrap}>
        <Image source={{ uri: listing.img }} style={styles.image} contentFit="cover" transition={200} />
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
