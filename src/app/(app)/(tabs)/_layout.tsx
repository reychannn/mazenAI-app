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
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: tabIcon('search-outline') }} />
      <Tabs.Screen name="ready" options={{ title: 'Get ready', tabBarIcon: tabIcon('shield-checkmark-outline') }} />
      <Tabs.Screen name="messages" options={{ title: 'Messages', tabBarIcon: tabIcon('chatbubble-outline') }} />
      <Tabs.Screen name="vault" options={{ title: 'Vault', tabBarIcon: tabIcon('documents-outline') }} />
      {/* Profile moved to the top bar (top-right); hidden from the bottom bar but still routable. */}
      <Tabs.Screen name="profile" options={{ href: null }} />
    </Tabs>
  )
}
