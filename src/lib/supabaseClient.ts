import 'react-native-url-polyfill/auto'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'

const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY

if (!url || !anon) {
  // Surfaced clearly in the console + a banner (see the sign-in gate) rather than a blank page.
  console.warn(
    '[PropClose AI] Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY. ' +
      'Copy .env.example to .env and fill in your Supabase project values, then restart Expo.',
  )
}

export const supabase = createClient(url ?? '', anon ?? '', {
  auth: {
    // React Native: persist the session in AsyncStorage (no localStorage on device).
    storage: AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
})

export const hasSupabaseConfig = Boolean(url && anon)
