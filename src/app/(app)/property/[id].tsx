import { Text } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { Screen } from '../../../components/Screen'

// Stub — replaced by the full PropertyDetail port in Phase 4.
export default function PropertyDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <Screen>
      <Text>Property {id}</Text>
    </Screen>
  )
}
