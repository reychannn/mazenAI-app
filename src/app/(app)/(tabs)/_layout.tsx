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
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('home-outline') }} />
      <Tabs.Screen name="chat" options={{ title: 'PropAI', tabBarIcon: tabIcon('sparkles-outline') }} />
      <Tabs.Screen name="professionals" options={{ title: 'Pros', tabBarIcon: tabIcon('people-outline') }} />
      <Tabs.Screen name="messages" options={{ title: 'Messages', tabBarIcon: tabIcon('chatbubble-outline') }} />
      <Tabs.Screen name="vault" options={{ title: 'Vault', tabBarIcon: tabIcon('documents-outline') }} />
      {/* Search stays reachable (Home's search bar pushes results here) but is off the
          bottom bar - the Home screen already owns all search entry points. */}
      <Tabs.Screen name="search" options={{ href: null }} />
      {/* Journey lives in the tab group so the bottom bar stays visible while you work
          through steps; hidden from the bar itself (reached from the Home tracker). */}
      <Tabs.Screen name="journey" options={{ href: null }} />
      {/* Profile moved to the top bar (top-right); hidden from the bottom bar but still routable. */}
      <Tabs.Screen name="profile" options={{ href: null }} />
    </Tabs>
  )
}
