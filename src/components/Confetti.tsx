import { useEffect, useRef } from 'react'
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native'
import { colors } from '../theme/tokens'

const CONFETTI_COLORS = [colors.teal, colors.teal600, '#8fe3d8', colors.floodWarn, '#F2C879', colors.ink2]
const { width, height } = Dimensions.get('window')

// Lightweight one-shot confetti burst (no native dependency). A single driver value
// animates every piece from above the screen down past the bottom, with drift + spin.
export function Confetti({ count = 90, duration = 4200 }: { count?: number; duration?: number }) {
  const t = useRef(new Animated.Value(0)).current
  const pieces = useRef(
    Array.from({ length: count }, () => ({
      startX: Math.random() * width,
      drift: (Math.random() - 0.5) * 140,
      startY: -30 - Math.random() * height * 0.6,
      size: 6 + Math.random() * 9,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      spin: (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 720),
      rounded: Math.random() < 0.4,
    })),
  ).current

  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }).start()
  }, [t, duration])

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => {
        const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [p.startY, height + 60] })
        const translateX = t.interpolate({ inputRange: [0, 1], outputRange: [p.startX, p.startX + p.drift] })
        const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] })
        const opacity = t.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] })
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              width: p.size,
              height: p.size * 0.6,
              backgroundColor: p.color,
              borderRadius: p.rounded ? p.size : 2,
              transform: [{ translateX }, { translateY }, { rotate }],
              opacity,
            }}
          />
        )
      })}
    </View>
  )
}
