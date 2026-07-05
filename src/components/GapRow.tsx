import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import * as DocumentPicker from 'expo-document-picker'
import * as FileSystem from 'expo-file-system/legacy'
import { decode } from 'base64-arraybuffer'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/AuthProvider'
import { useJourney } from '../journey/useJourney'
import type { Gap, ProfessionalRole } from '../lib/types'
import { resolveProfessional, ROLE_LABEL } from '../lib/professionals'
import { Button } from './Button'
import { Pill } from './Pill'
import { ScheduleModal } from './ScheduleModal'
import { card, colors, fonts, radius, spacing } from '../theme/tokens'

// A gap with a concrete next step. Resolve by a real Storage upload, a check-off, or
// (for gaps that require a licensed professional) by booking a call/meeting.
export function GapRow({ gap, bookRole }: { gap: Gap; bookRole?: ProfessionalRole }) {
  const { session } = useAuth()
  const { data, resolveGap, engageExpert, experts, primaryExperts } = useJourney()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [scheduling, setScheduling] = useState(false)
  const resolved = bookRole ? resolveProfessional(experts, primaryExperts, bookRole) : undefined
  const bookExpert = resolved?.expert

  const onUpload = async () => {
    if (!session || !data.journey) return
    const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, base64: true })
    if (res.canceled) return
    const asset = res.assets[0]
    setBusy(true)
    try {
      const b64 = asset.base64 ?? (await FileSystem.readAsStringAsync(asset.uri, { encoding: 'base64' }))
      const path = `${session.user.id}/${data.journey.id}/${gap.template_key ?? 'doc'}-${asset.name}`
      const { error } = await supabase.storage
        .from('documents')
        .upload(path, decode(b64), { contentType: asset.mimeType ?? 'application/octet-stream', upsert: true })
      if (error) throw error
      const { data: doc } = await supabase
        .from('documents')
        .insert({
          user_id: session.user.id, journey_id: data.journey.id,
          kind: gap.category, template_key: gap.template_key, storage_path: path, filename: asset.name,
        })
        .select('id')
        .single()
      await resolveGap(gap.id, 'upload', doc?.id)
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={[styles.card, gap.resolved && styles.resolved]}>
      <View style={styles.mark}>
        {gap.resolved ? (
          <View style={styles.checkDone}><Text style={styles.checkDoneText}>✓</Text></View>
        ) : (
          <View style={styles.checkOpen}><Text style={styles.checkOpenText}>•</Text></View>
        )}
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{gap.title}</Text>
          {gap.resolved
            ? <Pill variant="good">Resolved</Pill>
            : gap.severity === 'blocking'
              ? <Pill variant="blocking">Blocking</Pill>
              : <Pill variant="attention">Attention</Pill>}
        </View>
        {gap.detail ? <Text style={styles.detail}>{gap.detail}</Text> : null}
        {!gap.resolved && gap.next_step ? (
          <Text style={styles.next}><Text style={styles.nextLabel}>Next: </Text>{gap.next_step}</Text>
        ) : null}
        {!gap.resolved && bookRole && bookExpert ? (
          <View style={styles.proLine}>
            <Text style={styles.proLineText}>
              {resolved?.isPrimary ? 'Your primary' : 'Recommended'}: {bookExpert.name}
            </Text>
            <Pressable onPress={() => router.push(`/professionals?role=${bookRole}&from=gaps` as never)}>
              <Text style={styles.proChange}>Change →</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {!gap.resolved && (
        bookRole ? (
          <View style={styles.actions}>
            <Button variant="ghost" onPress={() => (bookExpert ? setScheduling(true) : resolveGap(gap.id, 'check'))}>
              {bookExpert ? 'Book' : 'Mark done'}
            </Button>
            {bookExpert ? (
              <ScheduleModal
                visible={scheduling}
                title={`Schedule with ${bookExpert.name}`}
                subtitle={bookExpert.firm ?? undefined}
                onClose={() => setScheduling(false)}
                onConfirm={(s) => { void engageExpert(bookExpert, 'gaps', s); void resolveGap(gap.id, 'check') }}
              />
            ) : null}
          </View>
        ) : (
          <View style={styles.actions}>
            <Button variant="ghost" loading={busy} onPress={onUpload}>{busy ? 'Uploading' : 'Upload'}</Button>
            <Button variant="ghost" onPress={() => resolveGap(gap.id, 'check')}>Mark done</Button>
          </View>
        )
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { ...card, flexDirection: 'row', padding: spacing.lg, gap: spacing.md },
  resolved: { opacity: 0.7 },
  mark: { marginTop: 2 },
  checkDone: { width: 24, height: 24, borderRadius: radius.full, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  checkDoneText: { color: colors.white, fontSize: 12 },
  checkOpen: { width: 24, height: 24, borderRadius: radius.full, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  checkOpenText: { color: colors.inkFaint, fontSize: 12 },
  body: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  title: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.ink },
  detail: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, marginTop: 4 },
  next: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.ink, marginTop: 4 },
  nextLabel: { fontFamily: fonts.sansSemiBold },
  proLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  proLineText: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.ink },
  proChange: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.teal600 },
  actions: { gap: spacing.sm, justifyContent: 'flex-start' },
})
