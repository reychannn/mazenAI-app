import { useState } from 'react'
import {
  KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { supabase } from '../../lib/supabaseClient'
import { Button } from '../../components/Button'
import { card, colors, fonts, radius, spacing } from '../../theme/tokens'

// Sign up / log in. First sign-up fires the DB trigger that creates the journey
// and its six milestone rows (browsing mode, all locked).
export default function SignIn() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setBusy(true); setMsg(null)
    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({ email: email.trim(), password })
        if (error) throw error
        setMsg('Account created. If email confirmation is on, check your inbox. Otherwise you are in.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      }
    } catch (err) {
      setMsg((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.center}
      >
        <View style={styles.brand}>
          <View style={styles.mark}><Text style={styles.markText}>P</Text></View>
          <Text style={styles.brandName}>PropClose AI</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</Text>
          <Text style={styles.sub}>
            Your Florida real estate readiness journey, from first step to recorded deed.
          </Text>

          <TextInput
            style={styles.input}
            placeholder="you@email.com"
            placeholderTextColor={colors.inkFaint}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={styles.input}
            placeholder="Password (6+ chars)"
            placeholderTextColor={colors.inkFaint}
            secureTextEntry
            autoCapitalize="none"
            value={password}
            onChangeText={setPassword}
          />
          <Button onPress={submit} loading={busy} fullWidth>
            {busy ? 'Please wait' : mode === 'signup' ? 'Create account' : 'Sign in'}
          </Button>

          {msg ? <Text style={styles.msg}>{msg}</Text> : null}

          <Pressable
            onPress={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setMsg(null) }}
            style={styles.switch}
          >
            <Text style={styles.switchText}>
              {mode === 'signup' ? 'Already have an account? Sign in' : 'New here? Create an account'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, marginBottom: spacing['2xl'] },
  mark: { width: 40, height: 40, borderRadius: radius.xl, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  markText: { color: colors.white, fontFamily: fonts.sansBold, fontSize: 18 },
  brandName: { fontFamily: fonts.displaySemiBold, fontSize: 20, color: colors.ink },
  card: { ...card, padding: spacing['3xl'] },
  title: { fontFamily: fonts.displaySemiBold, fontSize: 20, color: colors.ink },
  sub: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, marginTop: 4 },
  input: {
    marginTop: spacing.md,
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.xl,
    backgroundColor: colors.surface, paddingHorizontal: spacing.lg, paddingVertical: 12,
    fontFamily: fonts.sans, fontSize: 15, color: colors.ink,
  },
  msg: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.inkSoft, marginTop: spacing.md },
  switch: { marginTop: spacing.lg },
  switchText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.teal600 },
})
