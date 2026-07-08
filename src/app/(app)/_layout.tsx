import { useEffect } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { Redirect, Stack, usePathname, useRouter, type Href } from 'expo-router'
import { useAuth } from '../../auth/AuthProvider'
import { JourneyProvider, useJourney } from '../../journey/useJourney'
import { profileComplete } from '../../journey/requirements'
import { TopBar } from '../../components/TopBar'
import { colors } from '../../theme/tokens'

// One-time onboarding gate. As soon as the journey loads, a signed-in user who
// hasn't onboarded (and hasn't otherwise completed their profile) is sent to the
// onboarding screen once. After that it never appears in the main flow.
function AppStack() {
  const { loading, data } = useJourney()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (loading) return
    const p = data.profile
    if (!p) return
    const needsOnboarding = p.onboarded !== true && !profileComplete(p)
    const onOnboarding = pathname === '/onboarding'
    // Cast: the typed-routes map regenerates to include /onboarding on the next
    // expo start; the literal is valid at runtime today.
    if (needsOnboarding && !onOnboarding) router.replace('/onboarding' as Href)
  }, [loading, data.profile, pathname, router])

  return (
    <Stack screenOptions={{ header: () => <TopBar />, contentStyle: { backgroundColor: colors.paper } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
      <Stack.Screen name="property/[id]" options={{ presentation: 'card' }} />
      <Stack.Screen name="documents-intake" options={{ presentation: 'card' }} />
      <Stack.Screen name="offer" />
      <Stack.Screen name="contract" />
      <Stack.Screen name="close" />
      <Stack.Screen name="deed" />
    </Stack>
  )
}

export default function AppLayout() {
  const { session, loading } = useAuth()

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.teal} />
      </View>
    )
  }
  if (!session) return <Redirect href="/(auth)/sign-in" />

  return (
    <JourneyProvider>
      <AppStack />
    </JourneyProvider>
  )
}
