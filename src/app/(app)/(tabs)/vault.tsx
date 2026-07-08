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
import { docLabel } from '../../../lib/documents'
import type { DocumentRow, Service, Expert } from '../../../lib/types'
import { card, colors, fonts, radius, spacing, type } from '../../../theme/tokens'

// Vault: uploaded documents + the readiness report artifact (iterative_step1 §8).
export default function VaultScreen() {
  const { data, experts, closedProperties, plan } = useJourney()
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

  // Complete cost sum for the report: property price + closing costs & taxes + platform fee.
  const propertyPrice = Number(data.property?.price ?? 0)
  const additionalCosts = plan?.additional_costs ?? 0
  const platformFee = plan?.platform_fee ?? 0
  const grandTotal = propertyPrice + additionalCosts + platformFee

  return (
    <Screen>
      <PageHeader title="Vault" subtitle="Your documents and readiness report, in one place." />

      {/* Closed deeds - properties whose journey reached a recorded deed */}
      {closedProperties.length > 0 ? (
        <>
          <Text style={styles.h3}>Closed deeds</Text>
          <View style={styles.stack}>
            {closedProperties.map((p) => (
              <View key={p.id} style={styles.closedCard}>
                <Text style={styles.closedEmoji}>📜</Text>
                <View style={styles.closedInfo}>
                  <Text style={styles.closedAddress}>{p.address}</Text>
                  <Text style={styles.closedMeta}>
                    {[p.area, p.price ? money(p.price) : null, p.closed_at ? new Date(p.closed_at).toLocaleDateString() : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
                <Pill variant="teal">Deed recorded</Pill>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {/* Documents - the running checklist of everything uploaded, reused across
          properties so the same file is never requested twice. */}
      <Text style={[styles.h3, closedProperties.length > 0 && styles.h3Top]}>Documents</Text>
      {docs.length === 0 ? (
        <EmptyState icon="⛁" title="Nothing saved yet">
          Documents you upload while closing your gaps will live here, and carry over to your next
          property automatically.
        </EmptyState>
      ) : (
        <View style={styles.stack}>
          {docs.map((d) => (
            <View key={d.id} style={styles.docCard}>
              <View style={styles.docLeft}>
                <Text style={styles.docIcon}>📄</Text>
                <View style={styles.docMeta}>
                  <Text style={styles.docName}>{docLabel(d.template_key, d.kind)}</Text>
                  <Text style={styles.docKind} numberOfLines={1}>{d.filename ?? d.storage_path.split('/').pop()}</Text>
                </View>
              </View>
              <Pill variant="good">Uploaded</Pill>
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
          action={<Button onPress={() => router.push('/journey?focus=report')}>Go to readiness</Button>}
        >
          Generate your readiness report from the readiness step. It assembles your file and the
          professionals you engaged.
        </EmptyState>
      ) : (
        <View style={styles.reportStack}>
          {plan && propertyPrice > 0 ? (
            <View style={[styles.card, styles.cardAccent]}>
              <Text style={styles.h4Tight}>Complete cost summary</Text>
              <View style={styles.costRows}>
                <View style={styles.costRow}>
                  <Text style={styles.costLabel}>Property price</Text>
                  <Text style={[styles.costVal, type.tnum]}>{money(propertyPrice)}</Text>
                </View>
                <View style={styles.costRow}>
                  <Text style={styles.costLabel}>Closing costs & taxes (est.)</Text>
                  <Text style={[styles.costVal, type.tnum]}>{money(Math.round(additionalCosts))}</Text>
                </View>
                <View style={styles.costRow}>
                  <Text style={styles.costLabel}>Platform fee</Text>
                  <Text style={[styles.costVal, type.tnum]}>{money(Math.round(platformFee))}</Text>
                </View>
              </View>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total cost</Text>
                <Text style={[styles.totalVal, type.tnum]}>{money(Math.round(grandTotal))}</Text>
              </View>
              <Text style={styles.costNote}>
                Full cost to acquire this property. Most of the purchase price is typically covered by financing —
                your down payment, closing costs and platform fee are what’s due in cash at closing.
              </Text>
            </View>
          ) : null}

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
            <Text style={styles.h4Tight}>Professionals contacted</Text>
            <Text style={styles.accentSub}>
              We assembled your file and routed each regulated step to the right licensed professional — you never had to pick one.
            </Text>
            {plan?.professionals?.length ? (
              <View style={styles.prosList}>
                {plan.professionals.map((p) => (
                  <View key={p.role} style={styles.proRow}>
                    <Text style={styles.proText} numberOfLines={1}>
                      <Text style={styles.proName}>{p.name ?? p.role}</Text>
                      <Text style={styles.proRole}> · {p.role.replace('_', ' ')}{p.firm ? ` · ${p.firm}` : ''}</Text>
                    </Text>
                    <Pill variant="good">engaged</Pill>
                  </View>
                ))}
              </View>
            ) : engaged.length === 0 ? (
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

          {/* Packets the platform drafted and sent to each professional for signature. */}
          {plan?.drafts?.length ? (
            <View style={styles.card}>
              <Text style={styles.h4Tight}>Prepared &amp; sent for signature</Text>
              <View style={styles.prosList}>
                {plan.drafts.map((d, i) => (
                  <View key={i} style={styles.proRow}>
                    <Text style={styles.proText} numberOfLines={1}>
                      <Text style={styles.proName}>{d.role.replace('_', ' ')} packet</Text>
                      <Text style={styles.proRole}> · {d.subject}</Text>
                    </Text>
                    <Pill variant="teal">sent</Pill>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* Documents the buyer provided up front. */}
          {plan?.documents?.length ? (
            <View style={styles.card}>
              <Text style={styles.h4Tight}>Documents you provided</Text>
              <View style={styles.prosList}>
                {plan.documents.map((d) => (
                  <View key={d.key} style={styles.proRow}>
                    <Text style={styles.proText}><Text style={styles.proName}>{d.label}</Text></Text>
                    <Pill variant="good">received</Pill>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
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
  closedCard: {
    ...card, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg,
    borderLeftWidth: 4, borderLeftColor: colors.teal,
  },
  closedEmoji: { fontSize: 22 },
  closedInfo: { flex: 1 },
  closedAddress: { fontFamily: fonts.sansSemiBold, fontSize: 15, color: colors.ink },
  closedMeta: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.inkSoft, marginTop: 2 },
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

  costRows: { marginTop: spacing.sm },
  costRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 8,
  },
  costLabel: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft, flex: 1, marginRight: spacing.sm },
  costVal: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  totalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: spacing.md, paddingTop: spacing.sm,
  },
  totalLabel: { fontFamily: fonts.sansBold, fontSize: 15, color: colors.ink },
  totalVal: { fontFamily: fonts.sansExtraBold, fontSize: 22, color: colors.teal600 },
  costNote: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 17, color: colors.inkFaint, marginTop: spacing.md },
  accentSub: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.inkSoft, marginBottom: spacing.md },
  emptyPros: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkFaint },
  prosList: { gap: spacing.sm },
  proRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.paper, borderRadius: radius.lg, padding: spacing.md,
  },
  // minWidth:0 lets the text flex-shrink below its content so the trailing Pill
  // stays on-screen; numberOfLines then truncates it with an ellipsis.
  proText: { flex: 1, minWidth: 0, marginRight: spacing.sm },
  proName: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  proRole: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft },
})
