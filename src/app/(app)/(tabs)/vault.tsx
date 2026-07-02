import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Screen, PageHeader } from '../../../components/Screen'
import { EmptyState } from '../../../components/EmptyState'
import { Button } from '../../../components/Button'
import { Pill } from '../../../components/Pill'
import { supabase } from '../../../lib/supabaseClient'
import { useJourney } from '../../../journey/useJourney'
import { money } from '../../../lib/api'
import { complexityBand } from '../../../lib/analysis'
import type { DocumentRow, Service, Expert } from '../../../lib/types'
import { card, colors, fonts, radius, spacing, type } from '../../../theme/tokens'

// Vault: uploaded documents + the readiness report artifact (iterative_step1 §8).
export default function VaultScreen() {
  const { data, experts } = useJourney()
  const router = useRouter()
  const [docs, setDocs] = useState<DocumentRow[]>([])
  const [services, setServices] = useState<Service[]>([])

  useEffect(() => {
    if (!data.journey) return
    supabase.from('documents').select('*').eq('journey_id', data.journey.id)
      .then(({ data }) => setDocs((data as DocumentRow[]) ?? []))
    supabase.from('services').select('*').order('sort')
      .then(({ data }) => setServices((data as Service[]) ?? []))
  }, [data.journey])

  const report = data.journey?.report_generated
  const engaged = data.handoffs.filter((h) => h.status === 'engaged' || h.status === 'complete')
  const expertName = (id: string | null): Expert | undefined => experts.find((e) => e.id === id)
  const professionalCost = services.filter((s) => !s.free).reduce((a, s) => a + (s.price ?? 0), 0)

  return (
    <Screen>
      <PageHeader title="Vault" subtitle="Your documents and readiness report, in one place." />

      {/* Documents */}
      <Text style={styles.h3}>Documents</Text>
      {docs.length === 0 ? (
        <EmptyState icon="⛁" title="Nothing saved yet">
          Documents you upload while closing your gaps will live here.
        </EmptyState>
      ) : (
        <View style={styles.stack}>
          {docs.map((d) => (
            <View key={d.id} style={styles.docCard}>
              <View style={styles.docLeft}>
                <Text style={styles.docIcon}>📄</Text>
                <View style={styles.docMeta}>
                  <Text style={styles.docName}>{d.filename ?? d.storage_path.split('/').pop()}</Text>
                  <Text style={styles.docKind}>{d.kind ?? 'document'}</Text>
                </View>
              </View>
              <Pill variant="good">{d.status}</Pill>
            </View>
          ))}
        </View>
      )}

      {/* Readiness report */}
      <Text style={[styles.h3, styles.h3Top]}>Readiness report</Text>
      {!report ? (
        <EmptyState
          icon="📄"
          title="No report yet"
          action={<Button onPress={() => router.push('/ready')}>Go to Get ready</Button>}
        >
          Generate your readiness report from the Get ready step. It assembles your file and the
          professionals you engaged.
        </EmptyState>
      ) : (
        <View style={styles.reportStack}>
          <View style={styles.reportGrid}>
            <View style={styles.card}>
              <Text style={styles.h4}>Buyer</Text>
              <View style={styles.rows}>
                <Row k="Name" v={data.profile?.full_name} />
                <Row k="Status" v={data.profile?.us_status} />
                <Row k="Income" v={data.profile?.annual_income ? money(data.profile.annual_income) : undefined} />
                <Row k="Complexity" v={data.profile?.complexity_score != null ? `${complexityBand(data.profile.complexity_score)} (${data.profile.complexity_score})` : undefined} />
              </View>
            </View>
            <View style={styles.card}>
              <Text style={styles.h4}>Property</Text>
              <View style={styles.rows}>
                <Row k="Address" v={data.property?.address} />
                <Row k="Flood zone" v={data.property?.flood_zone} />
                <Row k="HOA" v={data.property?.hoa ? `${money(data.property.hoa)}/mo est.` : undefined} />
                <Row k="Financing" v={data.journey?.financing_pathway} />
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.h4Tight}>Cost transparency (illustrative)</Text>
            <View style={styles.buckets}>
              {(['data', 'professional', 'platform'] as const).map((bucket) => (
                <View key={bucket} style={styles.bucket}>
                  <Text style={styles.bucketLabel}>{bucket}</Text>
                  {services.filter((s) => s.bucket === bucket).map((s) => (
                    <View key={s.id} style={styles.bucketRow}>
                      <Text style={styles.bucketTitle}>{s.title}</Text>
                      <Text style={[styles.bucketPrice, type.tnum]}>{s.free ? 'Free' : money(s.price)}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </View>
            <Text style={styles.bucketNote}>
              Estimated professional services total about <Text style={type.tnum}>{money(professionalCost)}</Text>. Each provider sets actual costs.
            </Text>
          </View>

          <View style={[styles.card, styles.cardAccent]}>
            <Text style={styles.h4Tight}>Professionals connected</Text>
            <Text style={styles.accentSub}>
              We assembled your file and routed each regulated step to the right licensed professional.
            </Text>
            {engaged.length === 0 ? (
              <Text style={styles.emptyPros}>No professionals engaged yet.</Text>
            ) : (
              <View style={styles.prosList}>
                {engaged.map((h) => (
                  <View key={h.id} style={styles.proRow}>
                    <Text style={styles.proText}>
                      <Text style={styles.proName}>{expertName(h.expert_id)?.name ?? h.professional_role}</Text>
                      <Text style={styles.proRole}> · {h.professional_role.replace('_', ' ')}</Text>
                    </Text>
                    <Pill variant="good">{h.status}</Pill>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      )}
    </Screen>
  )
}

function Row({ k, v }: { k: string; v?: string | null }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowKey}>{k}</Text>
      <Text style={styles.rowVal}>{v ?? '·'}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  h3: { fontFamily: fonts.displaySemiBold, fontSize: 18, color: colors.ink, marginBottom: spacing.sm },
  h3Top: { marginTop: spacing['3xl'] },

  stack: { gap: spacing.sm },
  docCard: {
    ...card,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: spacing.lg,
  },
  docLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  docIcon: { fontSize: 18 },
  docMeta: { flex: 1 },
  docName: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  docKind: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkFaint, marginTop: 1 },

  reportStack: { gap: spacing.lg },
  reportGrid: { gap: spacing.lg },
  card: { ...card, padding: spacing.xl },
  cardAccent: { borderLeftWidth: 4, borderLeftColor: colors.teal },

  h4: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.ink, marginBottom: spacing.md },
  h4Tight: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.ink, marginBottom: 4 },

  rows: { gap: 0 },
  row: {
    flexDirection: 'row', justifyContent: 'space-between',
    borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 4,
  },
  rowKey: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkFaint },
  rowVal: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },

  buckets: { gap: spacing.sm, marginTop: spacing.sm },
  bucket: { backgroundColor: colors.paper, borderRadius: radius.lg, padding: spacing.md },
  bucketLabel: {
    fontFamily: fonts.sansBold, fontSize: 11, letterSpacing: 0.6,
    textTransform: 'uppercase', color: colors.inkFaint,
  },
  bucketRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  bucketTitle: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft, flex: 1 },
  bucketPrice: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  bucketNote: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkFaint, marginTop: spacing.md },

  accentSub: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, marginBottom: spacing.md },
  emptyPros: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkFaint },
  prosList: { gap: spacing.sm },
  proRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.paper, borderRadius: radius.lg, padding: spacing.md,
  },
  proText: { flex: 1, marginRight: spacing.sm },
  proName: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  proRole: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft },
})
