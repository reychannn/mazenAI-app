import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import type { FinanceEstimate } from '../lib/types'
import { money } from '../lib/api'
import { colors, fonts, radius, spacing, type } from '../theme/tokens'

// Renders the deterministic finance context (cash-to-close, monthly range, Finance
// Fit, live rate, financing paths). Educational estimates - a licensed lender
// confirms every binding number.

const BAND_COLOR: Record<string, string> = {
  'Strong Fit': colors.floodOk,
  'Suitable With Risks': colors.teal600,
  'Human or Lender Review': colors.floodWarn,
  'Not Suitable As Framed': colors.danger,
}

function pct(n?: number | null): string | null {
  return n == null ? null : `${(n * 100).toFixed(2)}%`
}

export function FinanceCard({
  est,
  loading,
  error,
}: {
  est?: FinanceEstimate
  loading?: boolean
  error?: string | null
}) {
  if (loading) {
    return (
      <View style={styles.wrap}>
        <Text style={type.label}>Cost & affordability</Text>
        <View style={[styles.card, styles.loadingBox]}>
          <ActivityIndicator size="small" color={colors.teal600} />
          <Text style={styles.loadingText}>Estimating with live rates…</Text>
        </View>
      </View>
    )
  }
  if (error && !est) {
    return (
      <View style={styles.wrap}>
        <Text style={type.label}>Cost & affordability</Text>
        <View style={styles.card}>
          <Text style={styles.errText}>Couldn't load. {error}</Text>
        </View>
      </View>
    )
  }
  if (!est) return null

  const fit = est.fit
  const rate = est.rates
  const s = est.scenarios
  const ctc = est.cash_to_close?.total
  const eligible = (est.pathways ?? []).filter((p) => p.eligible)
  const bandColor = fit ? BAND_COLOR[fit.band] ?? colors.teal600 : colors.teal600

  return (
    <View style={styles.wrap}>
      <View style={styles.headRow}>
        <Text style={type.label}>Cost & affordability</Text>
        {rate?.live && pct(rate.rate_30) ? (
          <View style={styles.rateChip}>
            <View style={styles.liveDot} />
            <Text style={styles.rateChipText}>{pct(rate.rate_30)} · 30-yr</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.card}>
        {s ? (
          <View style={styles.metrics}>
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>Est. cash to close</Text>
              <Text style={[styles.metricValue, type.tnum]}>{ctc != null ? money(Math.round(ctc)) : '-'}</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>Est. monthly</Text>
              <Text style={[styles.metricValue, type.tnum]}>{money(Math.round(s.expected.monthly_total))}</Text>
              <Text style={[styles.metricRange, type.tnum]}>
                {money(Math.round(s.best.monthly_total))}–{money(Math.round(s.worst.monthly_total))}
              </Text>
            </View>
          </View>
        ) : (
          <Text style={styles.noProperty}>Select a property to see cash-to-close and monthly cost.</Text>
        )}

        {fit ? (
          <View style={styles.fitRow}>
            <Text style={styles.fitLabel}>Finance Fit</Text>
            <View style={styles.fitRight}>
              <Text style={[styles.fitScore, { color: bandColor }, type.tnum]}>{fit.score}</Text>
              <Text style={styles.fitBand}>/100 · {fit.band}</Text>
            </View>
          </View>
        ) : null}

        {eligible.length > 0 ? (
          <View style={styles.paths}>
            {eligible.slice(0, 5).map((p) => (
              <View key={p.key} style={styles.pathChip}>
                <Text style={styles.pathChipText}>{p.name}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {est.loan_size?.is_jumbo ? (
          <Text style={styles.warn}>Above the conforming limit: a jumbo loan; a lender can confirm terms.</Text>
        ) : null}

        {est.assumptions?.[0] ? <Text style={styles.assume}>{est.assumptions[0]}</Text> : null}
        <Text style={styles.footnote}>Educational estimate. A licensed lender confirms every binding number.</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing['2xl'], gap: spacing.sm },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rateChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.teal50, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 4,
  },
  liveDot: { width: 6, height: 6, borderRadius: 999, backgroundColor: colors.teal600 },
  rateChipText: { fontFamily: fonts.sansSemiBold, fontSize: 11.5, color: colors.teal600 },
  card: {
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper,
    borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md,
  },
  metrics: { flexDirection: 'row', alignItems: 'flex-start' },
  metric: { flex: 1, gap: 2 },
  metricDivider: { width: 1, backgroundColor: colors.line, alignSelf: 'stretch', marginHorizontal: spacing.md },
  metricLabel: { fontFamily: fonts.sansBold, fontSize: 9.5, letterSpacing: 0.4, textTransform: 'uppercase', color: colors.inkFaint },
  metricValue: { fontFamily: fonts.sansBold, fontSize: 20, color: colors.ink, marginTop: 2 },
  metricRange: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft },
  noProperty: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  fitRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.md,
  },
  fitLabel: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink },
  fitRight: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  fitScore: { fontFamily: fonts.sansBold, fontSize: 20 },
  fitBand: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.inkSoft },
  paths: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pathChip: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 4 },
  pathChipText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.ink2 },
  loadingBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  loadingText: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  errText: { fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 18, color: colors.floodWarn },
  warn: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.floodWarn },
  assume: { fontFamily: fonts.sans, fontSize: 11.5, lineHeight: 16, color: colors.inkFaint },
  footnote: { fontFamily: fonts.sans, fontSize: 11.5, lineHeight: 16, color: colors.inkFaint },
})
