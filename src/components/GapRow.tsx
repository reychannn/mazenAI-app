import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import * as FileSystem from 'expo-file-system/legacy'
import { decode } from 'base64-arraybuffer'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/AuthProvider'
import { useJourney } from '../journey/useJourney'
import type { Gap } from '../lib/types'
import { Button } from './Button'
import { Pill } from './Pill'
import { card, colors, fonts, radius, spacing } from '../theme/tokens'

// A gap with a concrete next step. Resolve by a real Storage upload or a check-off.
export function GapRow({ gap }: { gap: Gap }) {
  const { session } = useAuth()
  const { data, resolveGap } = useJourney()
  const [busy, setBusy] = useState(false)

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
          kind: gap.category, storage_path: path, filename: asset.name,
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
      </View>

      {!gap.resolved && (
        <View style={styles.actions}>
          <Button variant="ghost" loading={busy} onPress={onUpload}>{busy ? 'Uploading' : 'Upload'}</Button>
          <Button variant="ghost" onPress={() => resolveGap(gap.id, 'check')}>Mark done</Button>
        </View>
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
  actions: { gap: spacing.sm, justifyContent: 'flex-start' },
})
