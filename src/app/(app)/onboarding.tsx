import { useState } from 'react'
import type { ReactNode } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { Picker } from '@react-native-picker/picker'
import { useRouter } from 'expo-router'
import { Screen } from '../../components/Screen'
import { Button } from '../../components/Button'
import { useJourney } from '../../journey/useJourney'
import { PROFILE_SECTIONS } from '../../journey/requirements'
import type { Profile as ProfileT } from '../../lib/types'
import { card, colors, fonts, radius, spacing, type } from '../../theme/tokens'

type Form = Partial<ProfileT>

// A sample buyer so the demo can skip straight to the autonomous flow.
const DEMO: Form = {
  full_name: 'Daniel Reyes', dob: '1990-05-14', citizenship: 'Mexico',
  us_status: 'H-1B', annual_income: 120000, credit_band: 'good',
  household: 'Single', co_buyer: '', goal: 'Buy a primary home',
  use_type: 'primary', move_timeline: '3–6 months',
}

// Captured ONCE (like setting up an Uber account), then never surfaced in the main
// flow. The agents use this to decide the financing route and the professionals; the
// user is never asked about any of it again.
export default function OnboardingScreen() {
  const { saveProfile } = useJourney()
  const router = useRouter()
  const [f, setF] = useState<Form>({})
  const [saving, setSaving] = useState(false)

  const set = (k: keyof ProfileT, v: string | number) => setF((p) => ({ ...p, [k]: v }))

  const finish = async (form: Form) => {
    setSaving(true)
    // Onboarding is the one-time capture — mark every section done and flag onboarded.
    const allDone = Object.fromEntries(PROFILE_SECTIONS.map((s) => [s, true]))
    await saveProfile(form, allDone, true)
    setSaving(false)
    router.replace('/')
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Set up once</Text>
        <Text style={styles.sub}>
          A few details so we can arrange your financing and assemble your team automatically. You’ll never be asked again.
        </Text>
      </View>

      <View style={styles.demoCard}>
        <Text style={styles.demoText}>In a hurry? Load a sample buyer and jump straight in.</Text>
        <Button variant="secondary" fullWidth onPress={() => void finish(DEMO)} disabled={saving}>
          Use demo persona
        </Button>
      </View>

      <View style={styles.card}>
        <Field label="Full name">
          <TextInput style={styles.input} placeholderTextColor={colors.inkFaint}
            value={f.full_name ?? ''} onChangeText={(v) => set('full_name', v)} />
        </Field>
        <Field label="US status">
          <View style={styles.pickerWrap}>
            <Picker selectedValue={f.us_status ?? ''} onValueChange={(v) => set('us_status', v)} style={styles.picker}>
              <Picker.Item label="Select" value="" />
              {['citizen', 'permanent_resident', 'H-1B', 'L-1', 'O-1', 'E-2', 'ITIN', 'foreign_national', 'DACA'].map((o) => (
                <Picker.Item key={o} label={o} value={o} />
              ))}
            </Picker>
          </View>
        </Field>
        <Field label="Annual income (USD)">
          <TextInput style={styles.input} keyboardType="numeric" placeholderTextColor={colors.inkFaint}
            value={f.annual_income != null ? String(f.annual_income) : ''}
            onChangeText={(v) => set('annual_income', Number(v))} />
        </Field>
        <Field label="Credit band">
          <View style={styles.pickerWrap}>
            <Picker selectedValue={f.credit_band ?? ''} onValueChange={(v) => set('credit_band', v)} style={styles.picker}>
              <Picker.Item label="Select" value="" />
              {['excellent', 'good', 'fair', 'thin/none'].map((o) => (
                <Picker.Item key={o} label={o} value={o} />
              ))}
            </Picker>
          </View>
        </Field>
        <Field label="Purchase use">
          <View style={styles.pickerWrap}>
            <Picker selectedValue={f.use_type ?? ''} onValueChange={(v) => set('use_type', v)} style={styles.picker}>
              <Picker.Item label="Select" value="" />
              {['primary', 'second_home', 'investment'].map((o) => (
                <Picker.Item key={o} label={o} value={o} />
              ))}
            </Picker>
          </View>
        </Field>
      </View>

      <View style={styles.saveBar}>
        <Button fullWidth onPress={() => void finish(f)} disabled={saving}>
          {saving ? 'Setting up…' : 'Continue'}
        </Button>
      </View>
    </Screen>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  header: { marginBottom: spacing.xl },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.ink, letterSpacing: -0.4 },
  sub: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft, marginTop: spacing.sm },
  demoCard: { ...card, padding: spacing.lg, marginBottom: spacing.xl, gap: spacing.md },
  demoText: { fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 19, color: colors.inkSoft },
  card: { ...card, padding: spacing.xl, gap: spacing.md },
  fieldLabel: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.inkSoft, marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg,
    backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: 10,
    fontFamily: fonts.sans, fontSize: 14, color: colors.ink,
  },
  pickerWrap: {
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg,
    backgroundColor: colors.surface, overflow: 'hidden', justifyContent: 'center',
  },
  picker: { color: colors.ink },
  saveBar: { marginTop: spacing.xl },
})
