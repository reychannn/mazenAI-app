import { useState } from 'react'
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker'
import { Button } from './Button'
import { colors, fonts, radius, spacing } from '../theme/tokens'

export interface Schedule { type: 'call' | 'meeting'; when: string }

function fmtDate(d: Date) {
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}
function fmtTime(d: Date) {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

// Bottom-sheet scheduler used when engaging any licensed professional: pick a call
// or a meeting, then a date and time. On confirm it returns a human-readable slot.
export function ScheduleModal({
  visible, title, subtitle, onClose, onConfirm,
}: {
  visible: boolean
  title: string
  subtitle?: string
  onClose: () => void
  onConfirm: (s: Schedule) => void
}) {
  const [type, setType] = useState<'call' | 'meeting'>('call')
  const [date, setDate] = useState<Date>(() => {
    const d = new Date()
    d.setHours(d.getHours() + 24)
    d.setMinutes(0, 0, 0)
    return d
  })
  const [androidMode, setAndroidMode] = useState<'date' | 'time' | null>(null)

  const onPickerChange = (_e: DateTimePickerEvent, picked?: Date) => {
    if (Platform.OS === 'android') setAndroidMode(null)
    if (picked) setDate(picked)
  }

  const confirm = () => {
    onConfirm({ type, when: `${fmtDate(date)} at ${fmtTime(date)}` })
    onClose()
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

        <Text style={styles.label}>How would you like to meet?</Text>
        <View style={styles.segment}>
          {(['call', 'meeting'] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => setType(t)}
              style={[styles.segmentItem, type === t && styles.segmentItemOn]}
            >
              <Text style={[styles.segmentText, type === t && styles.segmentTextOn]}>
                {t === 'call' ? 'Phone call' : 'In-person meeting'}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>When?</Text>
        {Platform.OS === 'ios' ? (
          <View style={styles.iosRow}>
            <DateTimePicker value={date} mode="date" display="compact" onChange={onPickerChange} />
            <DateTimePicker value={date} mode="time" display="compact" onChange={onPickerChange} />
          </View>
        ) : (
          <View style={styles.androidRow}>
            <Pressable style={styles.field} onPress={() => setAndroidMode('date')}>
              <Text style={styles.fieldLabel}>Date</Text>
              <Text style={styles.fieldValue}>{fmtDate(date)}</Text>
            </Pressable>
            <Pressable style={styles.field} onPress={() => setAndroidMode('time')}>
              <Text style={styles.fieldLabel}>Time</Text>
              <Text style={styles.fieldValue}>{fmtTime(date)}</Text>
            </Pressable>
          </View>
        )}
        {androidMode ? (
          <DateTimePicker value={date} mode={androidMode} onChange={onPickerChange} />
        ) : null}

        <View style={styles.actions}>
          <Button variant="ghost" onPress={onClose}>Cancel</Button>
          <Button onPress={confirm}>Confirm {type === 'call' ? 'call' : 'meeting'}</Button>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(11,37,64,0.4)' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: radius['3xl'], borderTopRightRadius: radius['3xl'],
    paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing['3xl'],
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: spacing.lg },
  title: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
  subtitle: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft, marginTop: 2 },
  label: { fontFamily: fonts.sansBold, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.inkSoft, marginTop: spacing.xl, marginBottom: spacing.sm },
  segment: { flexDirection: 'row', gap: spacing.sm },
  segmentItem: {
    flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg,
    paddingVertical: spacing.md, alignItems: 'center',
  },
  segmentItemOn: { borderColor: colors.teal, backgroundColor: colors.teal50 },
  segmentText: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.inkSoft },
  segmentTextOn: { color: colors.teal600 },
  iosRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  androidRow: { flexDirection: 'row', gap: spacing.sm },
  field: { flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, padding: spacing.md },
  fieldLabel: { fontFamily: fonts.sans, fontSize: 11, color: colors.inkFaint },
  fieldValue: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.ink, marginTop: 2 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.md, marginTop: spacing['2xl'] },
})
