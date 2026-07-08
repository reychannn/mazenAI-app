import { Tabs } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { ColorValue, Platform } from 'react-native'
import { colors, fonts } from '../../../theme/tokens'

type IconName = keyof typeof Ionicons.glyphMap

function tabIcon(name: IconName) {
  return ({ color, size }: { color: ColorValue; size: number }) => (
    <Ionicons name={name} size={size ?? 22} color={color as string} />
  )
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.teal600,
        tabBarInactiveTintColor: colors.inkFaint,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          height: Platform.OS === 'ios' ? 86 : 64,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 28 : 8,
        },
        tabBarLabelStyle: { fontFamily: fonts.sansMedium, fontSize: 10.5 },
      }}
    >
      {/* The autonomous ("Uber") surface is intentionally minimal: pick a property
          (Home), watch the platform run the deal (Progress), collect the artifacts
          (Vault). No professional directory, no chat, no manual steps. */}
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('home-outline') }} />
      <Tabs.Screen name="journey" options={{ title: 'Progress', tabBarIcon: tabIcon('pulse-outline') }} />
      <Tabs.Screen name="vault" options={{ title: 'Vault', tabBarIcon: tabIcon('documents-outline') }} />
      {/* Search stays reachable (Home's search bar pushes results here) but is off the bar. */}
      <Tabs.Screen name="search" options={{ href: null }} />
      {/* Removed from the user flow — the platform handles all of this now, but the
          routes remain so deep links and background logic don't break. */}
      <Tabs.Screen name="chat" options={{ href: null }} />
      <Tabs.Screen name="professionals" options={{ href: null }} />
      <Tabs.Screen name="messages" options={{ href: null }} />
      <Tabs.Screen name="profile" options={{ href: null }} />
    </Tabs>
  )
}
