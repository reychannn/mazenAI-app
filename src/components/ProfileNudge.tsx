import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Button } from './Button'
import { cardShadow, colors, fonts, radius, spacing } from '../theme/tokens'

// Coach popup pinned to the top-right, its caret pointing up at the profile icon in
// the top bar. Shown to a new buyer until they act on it or dismiss it.
export function ProfileCoachPopup({ onFill, onDismiss }: { onFill: () => void; onDismiss: () => void }) {
  return (
    <View style={styles.coachWrap} pointerEvents="box-none">
      <View style={styles.caret} />
      <View style={styles.coachCard}>
        <Pressable onPress={onDismiss} hitSlop={10} style={styles.close}>
          <Ionicons name="close" size={18} color={colors.inkFaint} />
        </Pressable>
        <Text style={styles.coachTitle}>Start with your profile</Text>
        <Text style={styles.coachBody}>
          Tap the profile icon up here any time. Finish it before selecting a property so your Fit
          scores are real.
        </Text>
        <View style={styles.coachBtn}>
          <Button onPress={onFill}>Fill profile</Button>
        </View>
      </View>
    </View>
  )
}

// Persistent slim banner at the top of Home, reminding the buyer to complete their
// profile before choosing a property.
export function ProfileBanner({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.banner, pressed && styles.bannerPressed]}>
      <Ionicons name="person-circle-outline" size={20} color={colors.teal600} />
      <Text style={styles.bannerText}>Complete your profile before selecting a property</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.teal600} />
    </Pressable>
  )
}

const CARD_W = 250

const styles = StyleSheet.create({
  coachWrap: { position: 'absolute', top: 6, right: spacing.lg, width: CARD_W, alignItems: 'flex-end', zIndex: 20 },
  caret: {
    width: 0, height: 0, marginRight: 10,
    borderLeftWidth: 8, borderRightWidth: 8, borderBottomWidth: 9,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: colors.ink,
  },
  coachCard: {
    width: CARD_W, backgroundColor: colors.ink, borderRadius: radius['2xl'],
    padding: spacing.lg, ...cardShadow,
  },
  close: { position: 'absolute', top: spacing.sm, right: spacing.sm, padding: 2 },
  coachTitle: { fontFamily: fonts.sansBold, fontSize: 15, color: colors.white, paddingRight: spacing.lg },
  coachBody: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  coachBtn: { marginTop: spacing.md, alignItems: 'flex-start' },

  banner: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.teal50, borderBottomWidth: 1, borderBottomColor: '#cdeae6',
    paddingHorizontal: spacing.xl, paddingVertical: spacing.md,
  },
  bannerPressed: { backgroundColor: '#d8f0ec' },
  bannerText: { flex: 1, fontFamily: fonts.sansSemiBold, fontSize: 13.5, color: colors.ink },
})
