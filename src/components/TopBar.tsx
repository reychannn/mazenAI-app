import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fonts, radius } from '../theme/tokens'

// Persistent app top bar: PropAI brand on the left, profile on the right.
// Rendered as the (app) stack header, so it shows on every authenticated screen.
export function TopBar() {
  const router = useRouter()
  const insets = useSafeAreaInsets()

  return (
    <View style={[styles.bar, { paddingTop: insets.top, height: 54 + insets.top }]}>
      <Pressable style={styles.brand} onPress={() => router.push('/')} hitSlop={8}>
        <View style={styles.mark}><Text style={styles.markText}>P</Text></View>
        <Text style={styles.brandText}>PropAI</Text>
      </Pressable>

      <Pressable onPress={() => router.push('/profile')} hitSlop={10}>
        <Ionicons name="person-circle-outline" size={30} color={colors.ink} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20,
    backgroundColor: colors.surface,
    borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: {
    width: 28, height: 28, borderRadius: radius.lg, backgroundColor: colors.teal,
    alignItems: 'center', justifyContent: 'center',
  },
  markText: { fontFamily: fonts.displaySemiBold, fontSize: 16, color: colors.ink },
  brandText: { fontFamily: fonts.sansExtraBold, fontSize: 18, color: colors.ink, letterSpacing: -0.2 },
})
