import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { Picker } from '@react-native-picker/picker'
import { useRouter } from 'expo-router'
import { Screen } from '../../../components/Screen'
import { Button } from '../../../components/Button'
import { Pill } from '../../../components/Pill'
import { useJourney } from '../../../journey/useJourney'
import { useAuth } from '../../../auth/AuthProvider'
import { PROFILE_SECTIONS } from '../../../journey/requirements'
import { computeComplexity, complexityBand } from '../../../lib/analysis'
import type { Profile as ProfileT } from '../../../lib/types'
import { card, cardShadow, colors, fonts, radius, spacing, type } from '../../../theme/tokens'

type Form = Partial<ProfileT>

const DEMO: Form = {
  full_name: 'Daniel Reyes', dob: '1990-05-14', citizenship: 'Mexico',
  us_status: 'H-1B', annual_income: 120000, credit_band: 'good',
  household: 'Single', co_buyer: '', goal: 'Buy a primary home',
  use_type: 'primary', move_timeline: '3–6 months',
}

const SECTION_FIELDS: Record<string, (keyof ProfileT)[]> = {
  identity: ['full_name', 'citizenship'],
  residency: ['us_status'],
  income: ['annual_income', 'credit_band'],
  family: ['household'],
  goals: ['goal', 'use_type'],
  timeline: ['move_timeline'],
}

function computeSectionsDone(f: Form): Record<string, boolean> {
  const out: Record<string, boolean> = {}
  for (const s of PROFILE_SECTIONS) {
    out[s] = SECTION_FIELDS[s].every((k) => {
      const v = f[k]
      return v !== null && v !== undefined && String(v).trim() !== ''
    })
  }
  return out
}

export default function ProfileScreen() {
  const { data, saveProfile } = useJourney()
  const { signOut } = useAuth()
  const router = useRouter()
  const [f, setF] = useState<Form>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (data.profile) {
      const { user_id, complexity_score, sections_done, ...rest } = data.profile
      void user_id; void complexity_score; void sections_done
      setF(rest)
    }
  }, [data.profile])

  const sectionsDone = useMemo(() => computeSectionsDone(f), [f])
  const allDone = PROFILE_SECTIONS.every((s) => sectionsDone[s])
  const complexity = computeComplexity(f)
  const set = (k: keyof ProfileT, v: string | number) => setF((p) => ({ ...p, [k]: v }))

  const save = async () => {
    setSaving(true)
    await saveProfile(f, sectionsDone)
    setSaving(false)
    router.push('/')
  }

  const doneCount = PROFILE_SECTIONS.filter((s) => sectionsDone[s]).length

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>Your profile</Text>
          <Button variant="ghost" onPress={() => setF(DEMO)} style={styles.demoBtn}>Use demo persona</Button>
        </View>
        <Text style={styles.headerSub}>
          Optional, but it powers your Fit score on every home. Answered once, applied everywhere.
        </Text>
      </View>

      {/* Persona read (derived) */}
      <View style={styles.personaCard}>
        <View style={styles.personaLeft}>
          <Text style={styles.personaEyebrow}>Persona read (derived)</Text>
          <Text style={styles.personaBand}>{complexityBand(complexity)}</Text>
          <Text style={styles.personaDetail}>
            Complexity shapes which programs and professionals your journey routes to.
          </Text>
        </View>
        <View style={styles.personaRight}>
          <Text style={[styles.personaScore, type.tnum]}>{complexity}</Text>
          <Text style={styles.personaOutOf}>/ 100</Text>
        </View>
      </View>

      <View style={styles.sections}>
        <Section title="Identity" done={sectionsDone.identity}>
          <Field label="Full name">
            <TextInput
              style={styles.input}
              placeholderTextColor={colors.inkFaint}
              value={f.full_name ?? ''}
              onChangeText={(v) => set('full_name', v)}
            />
          </Field>
          <Field label="Date of birth">
            <TextInput
              style={styles.input}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.inkFaint}
              value={f.dob ?? ''}
              onChangeText={(v) => set('dob', v)}
            />
          </Field>
          <Field label="Citizenship">
            <TextInput
              style={styles.input}
              placeholder="e.g. Mexico"
              placeholderTextColor={colors.inkFaint}
              value={f.citizenship ?? ''}
              onChangeText={(v) => set('citizenship', v)}
            />
          </Field>
        </Section>

        <Section title="Residency and status" done={sectionsDone.residency}>
          <Field label="US status">
            <View style={styles.pickerWrap}>
              <Picker
                selectedValue={f.us_status ?? ''}
                onValueChange={(v) => set('us_status', v)}
                style={styles.picker}
              >
                <Picker.Item label="Select" value="" />
                {['citizen', 'permanent_resident', 'H-1B', 'L-1', 'O-1', 'E-2', 'ITIN', 'foreign_national', 'DACA'].map((o) => (
                  <Picker.Item key={o} label={o} value={o} />
                ))}
              </Picker>
            </View>
          </Field>
          <Text style={styles.hint}>
            Foreign-national and visa paths are surfaced. A lender confirms eligibility.
          </Text>
        </Section>

        <Section title="Income and credit" done={sectionsDone.income}>
          <Field label="Annual income (USD)">
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              placeholderTextColor={colors.inkFaint}
              value={f.annual_income != null ? String(f.annual_income) : ''}
              onChangeText={(v) => set('annual_income', Number(v))}
            />
          </Field>
          <Field label="Credit band">
            <View style={styles.pickerWrap}>
              <Picker
                selectedValue={f.credit_band ?? ''}
                onValueChange={(v) => set('credit_band', v)}
                style={styles.picker}
              >
                <Picker.Item label="Select" value="" />
                {['excellent', 'good', 'fair', 'thin/none'].map((o) => (
                  <Picker.Item key={o} label={o} value={o} />
                ))}
              </Picker>
            </View>
          </Field>
        </Section>

        <Section title="Family" done={sectionsDone.family}>
          <Field label="Household">
            <View style={styles.pickerWrap}>
              <Picker
                selectedValue={f.household ?? ''}
                onValueChange={(v) => set('household', v)}
                style={styles.picker}
              >
                <Picker.Item label="Select" value="" />
                {['Single', 'Couple', 'Family with children'].map((o) => (
                  <Picker.Item key={o} label={o} value={o} />
                ))}
              </Picker>
            </View>
          </Field>
          <Field label="Co-buyer (optional)">
            <TextInput
              style={styles.input}
              placeholderTextColor={colors.inkFaint}
              value={f.co_buyer ?? ''}
              onChangeText={(v) => set('co_buyer', v)}
            />
          </Field>
        </Section>

        <Section title="Goals" done={sectionsDone.goals}>
          <Field label="Goal">
            <TextInput
              style={styles.input}
              placeholder="e.g. Buy a primary home"
              placeholderTextColor={colors.inkFaint}
              value={f.goal ?? ''}
              onChangeText={(v) => set('goal', v)}
            />
          </Field>
          <Field label="Use type">
            <View style={styles.pickerWrap}>
              <Picker
                selectedValue={f.use_type ?? ''}
                onValueChange={(v) => set('use_type', v)}
                style={styles.picker}
              >
                <Picker.Item label="Select" value="" />
                {['primary', 'second_home', 'investment'].map((o) => (
                  <Picker.Item key={o} label={o} value={o} />
                ))}
              </Picker>
            </View>
          </Field>
        </Section>

        <Section title="Timeline" done={sectionsDone.timeline}>
          <Field label="Move timeline">
            <View style={styles.pickerWrap}>
              <Picker
                selectedValue={f.move_timeline ?? ''}
                onValueChange={(v) => set('move_timeline', v)}
                style={styles.picker}
              >
                <Picker.Item label="Select" value="" />
                {['ASAP', '3–6 months', '6–12 months', 'Just exploring'].map((o) => (
                  <Picker.Item key={o} label={o} value={o} />
                ))}
              </Picker>
            </View>
          </Field>
        </Section>
      </View>

      {/* Save bar (normal card at the end, not sticky) */}
      <View style={styles.saveBar}>
        <Text style={styles.saveText}>
          <Text style={type.tnum}>{doneCount}</Text> of <Text style={type.tnum}>{PROFILE_SECTIONS.length}</Text> sections complete
          {allDone ? <Text style={styles.saveOn}>  Fit scores are on.</Text> : null}
        </Text>
        <Button onPress={save} disabled={saving}>{saving ? 'Saving' : 'Save profile'}</Button>
      </View>

      <View style={styles.signOut}>
        <Button variant="ghost" onPress={signOut} fullWidth>Sign out</Button>
      </View>
    </Screen>
  )
}

function Section({ title, done, children }: { title: string; done: boolean; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {done ? <Pill variant="good">Complete</Pill> : <Pill variant="neutral">Finish</Pill>}
      </View>
      <View style={styles.fields}>{children}</View>
    </View>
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
  header: { marginBottom: spacing['2xl'] },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  headerTitle: { flexShrink: 1, fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.ink, letterSpacing: -0.4 },
  demoBtn: { paddingHorizontal: 14, paddingVertical: 9 },
  headerSub: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.inkSoft, marginTop: spacing.sm },
  personaCard: {
    ...card,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: spacing.xl, marginBottom: spacing.xl, gap: spacing.lg,
  },
  personaLeft: { flex: 1 },
  personaEyebrow: {
    fontFamily: fonts.sansBold, fontSize: 11, letterSpacing: 0.6,
    textTransform: 'uppercase', color: colors.inkFaint,
  },
  personaBand: { fontFamily: fonts.displaySemiBold, fontSize: 18, color: colors.ink, marginTop: 2 },
  personaDetail: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.inkSoft, marginTop: 2 },
  personaRight: { alignItems: 'flex-end' },
  personaScore: { fontFamily: fonts.sansExtraBold, fontSize: 30, color: colors.teal600 },
  personaOutOf: { fontFamily: fonts.sans, fontSize: 11, color: colors.inkFaint },

  sections: { gap: spacing.xl },

  card: { ...card, padding: spacing.xl },
  sectionHead: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  sectionTitle: { ...type.h3 },
  fields: { gap: spacing.md },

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
  hint: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkFaint },

  saveBar: {
    ...card, ...cardShadow,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderRadius: radius['2xl'], padding: spacing.lg, marginTop: spacing['2xl'], gap: spacing.md,
  },
  saveText: { flex: 1, fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft },
  saveOn: { fontFamily: fonts.sansSemiBold, color: colors.teal600 },

  signOut: { marginTop: spacing.xl },
})
