import { Redirect, Stack } from 'expo-router'
import { useAuth } from '../../auth/AuthProvider'

export default function AuthLayout() {
  const { session, loading } = useAuth()
  if (loading) return null
  // Already signed in → bounce to the app.
  if (session) return <Redirect href="/(app)/(tabs)" />
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FBFAF7' } }} />
}
