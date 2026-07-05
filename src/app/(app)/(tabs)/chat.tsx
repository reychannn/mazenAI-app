import { useRef, useState } from 'react'
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { sendChat, hasAgentApi, type AgentFlag } from '../../../lib/agentApi'
import { FinanceCard } from '../../../components/FinanceCard'
import type { FinanceEstimate, LegalContext } from '../../../lib/types'
import { card, colors, fonts, radius, spacing, type as t } from '../../../theme/tokens'

type Turn = { role: 'user' | 'assistant'; content: string }

const SEVERITY_COLOR: Record<AgentFlag['severity'], string> = {
  high: colors.danger,
  medium: colors.floodWarn,
  low: colors.inkFaint,
}

export default function ChatScreen() {
  const [turns, setTurns] = useState<Turn[]>([
    {
      role: 'assistant',
      content:
        "Hi, I'm your PropAI guide. Tell me about the move you're planning and I'll help you get transaction-ready. To start: are you buying, selling, or renting, and roughly where in Florida?",
    },
  ])
  const [flags, setFlags] = useState<AgentFlag[]>([])
  const [finance, setFinance] = useState<FinanceEstimate | undefined>()
  const [legal, setLegal] = useState<LegalContext | undefined>()
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [sessionId, setSessionId] = useState<string | undefined>(undefined)
  const scrollRef = useRef<ScrollView>(null)

  const scrollToEnd = () => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50)

  async function send() {
    const text = input.trim()
    if (!text || loading) return
    setInput('')
    setTurns((prev) => [...prev, { role: 'user', content: text }])
    setLoading(true)
    scrollToEnd()
    try {
      const res = await sendChat(text, { sessionId })
      setSessionId(res.session_id)
      setTurns((prev) => [...prev, { role: 'assistant', content: res.answer }])
      if (res.flags?.length) setFlags(res.flags)
      if (res.fi_context) setFinance(res.fi_context)
      if (res.legal_context?.passages?.length) setLegal(res.legal_context)
    } catch (e) {
      setTurns((prev) => [
        ...prev,
        { role: 'assistant', content: `⚠️ Couldn't reach the assistant. ${(e as Error).message}` },
      ])
    } finally {
      setLoading(false)
      scrollToEnd()
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={t.h2}>PropAI</Text>
        <Text style={styles.disclaimer}>Information and guidance, not legal or financial advice.</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <ScrollView ref={scrollRef} contentContainerStyle={styles.thread} keyboardShouldPersistTaps="handled">
          {!hasAgentApi && (
            <View style={[styles.bubble, styles.system]}>
              <Text style={styles.systemText}>
                Agent service not configured. Set EXPO_PUBLIC_AGENT_API_URL in .env and start the backend.
              </Text>
            </View>
          )}

          {turns.map((turn, i) => (
            <View
              key={i}
              style={[styles.bubble, turn.role === 'user' ? styles.user : styles.assistant]}
            >
              <Text style={turn.role === 'user' ? styles.userText : styles.assistantText}>
                {turn.content}
              </Text>
            </View>
          ))}

          {loading && (
            <View style={[styles.bubble, styles.assistant, styles.typing]}>
              <ActivityIndicator size="small" color={colors.teal600} />
              <Text style={styles.typingText}>Thinking…</Text>
            </View>
          )}

          {finance ? <FinanceCard est={finance} /> : null}

          {legal?.passages?.length ? (
            <View style={styles.flags}>
              <Text style={t.label}>Sources</Text>
              {legal.passages.map((p, i) => (
                <View key={`${p.citation}-${i}`} style={styles.sourceCard}>
                  <Text style={styles.sourceTitle}>{p.title}</Text>
                  <Text style={styles.sourceCite}>{p.citation}</Text>
                  <Text style={styles.sourceText} numberOfLines={3}>
                    {p.text}
                  </Text>
                </View>
              ))}
              <Text style={styles.disclaimer}>Educational: cited rules, not legal advice.</Text>
            </View>
          ) : null}

          {flags.length > 0 && (
            <View style={styles.flags}>
              <Text style={t.label}>Flags to review with a professional</Text>
              {flags.map((f, i) => (
                <View key={`${f.code}-${i}`} style={styles.flagCard}>
                  <View style={[styles.flagDot, { backgroundColor: SEVERITY_COLOR[f.severity] }]} />
                  <View style={styles.flex}>
                    <Text style={styles.flagTitle}>{f.title}</Text>
                    <Text style={styles.flagDetail}>{f.detail}</Text>
                    {f.citation ? <Text style={styles.flagCite}>{f.citation}</Text> : null}
                    {f.routing ? <Text style={styles.flagRoute}>→ {f.routing}</Text> : null}
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Ask anything about your transaction…"
            placeholderTextColor={colors.inkFaint}
            multiline
            onSubmitEditing={send}
            returnKeyType="send"
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!input.trim() || loading) && styles.sendBtnOff]}
            onPress={send}
            disabled={!input.trim() || loading}
          >
            <Ionicons name="arrow-up" size={20} color={colors.white} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1 },
  header: {
    paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  disclaimer: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkFaint, marginTop: 2 },
  thread: { padding: spacing.xl, gap: spacing.md, paddingBottom: spacing.xl },
  bubble: { maxWidth: '86%', paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderRadius: radius['2xl'] },
  user: { alignSelf: 'flex-end', backgroundColor: colors.teal600, borderBottomRightRadius: 6 },
  assistant: { alignSelf: 'flex-start', ...card, borderBottomLeftRadius: 6 },
  system: { alignSelf: 'stretch', maxWidth: '100%', backgroundColor: colors.floodAmberBg, borderColor: colors.floodWarn, borderWidth: 1 },
  userText: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.white },
  assistantText: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.ink },
  systemText: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.floodAmberText },
  typing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  typingText: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft },
  flags: { marginTop: spacing.sm, gap: spacing.sm },
  flagCard: { ...card, flexDirection: 'row', gap: spacing.md, padding: spacing.lg, alignItems: 'flex-start' },
  sourceCard: { ...card, padding: spacing.lg, gap: 2 },
  sourceTitle: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  sourceCite: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.teal600 },
  sourceText: { fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 18, color: colors.inkSoft, marginTop: 2 },
  flagDot: { width: 10, height: 10, borderRadius: 999, marginTop: 5 },
  flagTitle: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  flagDetail: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.inkSoft, marginTop: 2 },
  flagCite: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.teal600, marginTop: 4 },
  flagRoute: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.ink2, marginTop: 2 },
  inputRow: {
    flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm,
    paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg,
    borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface,
  },
  input: {
    flex: 1, maxHeight: 120, minHeight: 44,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
    borderRadius: radius['2xl'],
    paddingHorizontal: spacing.lg, paddingTop: 12, paddingBottom: 12,
    fontFamily: fonts.sans, fontSize: 15, color: colors.ink,
  },
  sendBtn: {
    width: 44, height: 44, borderRadius: 999, backgroundColor: colors.teal600,
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtnOff: { backgroundColor: colors.inkFaint },
})
