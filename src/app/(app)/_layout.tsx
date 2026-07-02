import { ActivityIndicator, View } from 'react-native'
import { Redirect, Stack } from 'expo-router'
import { useAuth } from '../../auth/AuthProvider'
import { JourneyProvider } from '../../journey/useJourney'
import { TopBar } from '../../components/TopBar'
import { colors } from '../../theme/tokens'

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
      <Stack screenOptions={{ header: () => <TopBar />, contentStyle: { backgroundColor: colors.paper } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="property/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="offer" />
        <Stack.Screen name="contract" />
        <Stack.Screen name="close" />
        <Stack.Screen name="deed" />
      </Stack>
    </JourneyProvider>
  )
}
