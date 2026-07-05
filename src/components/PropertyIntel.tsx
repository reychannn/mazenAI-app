import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import type { PropertyIntelligence } from '../lib/types'
import { colors, fonts, radius, spacing, type } from '../theme/tokens'

// Renders the Miami-Dade county intelligence bundle as compact cards. Only rows
// with data show, so a partial fetch still looks intentional. Read-only surfacing
// of public county records - factors to review with a professional, not advice.

function yearOf(v: number | string | null | undefined): string | null {
  if (v == null || v === '') return null
  if (typeof v === 'number') {
    const d = new Date(v > 1e12 ? v : v * 1000)
    return Number.isNaN(d.getFullYear()) ? String(v) : String(d.getFullYear())
  }
  const m = String(v).match(/\d{4}/)
  return m ? m[0] : String(v)
}

function Row({ label, value }: { label: string; value?: string | number | null }) {
  if (value == null || value === '' || value === 'null') return null
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, type.tnum]} numberOfLines={2}>
        {String(value)}
      </Text>
    </View>
  )
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  const kids = Array.isArray(children) ? children.filter(Boolean) : children
  if (Array.isArray(kids) && kids.length === 0) return null
  return (
    <View style={styles.block}>
      <Text style={styles.blockTitle}>{title}</Text>
      <View style={styles.blockBody}>{children}</View>
    </View>
  )
}

export function PropertyIntel({
  intel,
  loading,
  error,
}: {
  intel?: PropertyIntelligence
  loading?: boolean
  error?: string | null
}) {
  if (loading) {
    return (
      <View style={styles.wrap}>
        <Text style={type.label}>Property intelligence</Text>
        <View style={[styles.block, styles.loadingBox]}>
          <ActivityIndicator size="small" color={colors.teal600} />
          <Text style={styles.loadingText}>Pulling Miami-Dade county records…</Text>
        </View>
      </View>
    )
  }
  if (error && !intel) {
    return (
      <View style={styles.wrap}>
        <Text style={type.label}>Property intelligence</Text>
        <View style={styles.block}>
          <Text style={styles.errText}>Couldn't load. {error}</Text>
        </View>
      </View>
    )
  }
  if (!intel) return null

  const z = intel.zoning ?? {}
  const h = intel.hazards ?? {}
  const e = intel.environmental ?? {}
  const o = intel.ownership ?? {}
  const permits = intel.permits?.recent ?? []
  const violations = intel.code_violations?.items ?? []
  const sources = intel.provenance?.sources?.length ?? 0

  const boolTxt = (b?: boolean | null) => (b == null ? null : b ? 'Yes' : 'No')

  return (
    <View style={styles.wrap}>
      <Text style={type.label}>Property intelligence</Text>

      <Block title="Location & zoning">
        <Row label="Municipality" value={z.municipality ?? intel.jurisdiction?.name} />
        <Row label="Zoning" value={[z.zone, z.zone_desc].filter(Boolean).join(' · ')} />
        <Row label="Land use" value={intel.land_use?.description} />
        <Row label="Max height" value={z.max_height != null ? `${z.max_height} ft` : null} />
        <Row label="FAR" value={z.far} />
        <Row label="Mixed use" value={z.mixed_use} />
      </Block>

      <Block title="Hazards & flood">
        <Row
          label="Hurricane evac"
          value={
            h.hurricane_evac_zone
              ? `Zone ${h.hurricane_evac_zone}${h.hurricane_evac_category ? ` · Cat ${h.hurricane_evac_category}` : ''}`
              : null
          }
        />
        <Row label="Storm surge" value={h.storm_surge_zone ? `Zone ${h.storm_surge_zone}` : null} />
        <Row label="County flood zone" value={h.county_flood_zone} />
      </Block>

      <Block title="Environmental">
        <Row
          label="Ground elevation"
          value={e.ground_elevation_ft != null ? `${e.ground_elevation_ft} ft` : null}
        />
        <Row label="In wetland" value={boolTxt(e.in_wetland)} />
        <Row label="Coastal control line" value={e.near_coastal_control_line ? 'Nearby' : boolTxt(e.near_coastal_control_line)} />
      </Block>

      <Block title="Ownership & parcel">
        <Row label="Owner" value={o.owners?.length ? o.owners.join(', ') : null} />
        <Row label="Parent folio" value={o.parent_folio} />
      </Block>

      {permits.length > 0 && (
        <Block title={`Permits (${intel.permits?.count ?? permits.length})`}>
          {permits.slice(0, 3).map((p, i) => (
            <View key={i} style={styles.listItem}>
              <Text style={styles.listMain} numberOfLines={1}>
                {p.description || p.type || p.number || 'Permit'}
              </Text>
              <Text style={styles.listMeta}>
                {[p.type, yearOf(p.issued)].filter(Boolean).join(' · ')}
              </Text>
            </View>
          ))}
        </Block>
      )}

      {violations.length > 0 && (
        <Block title={`Open code violations (${intel.code_violations?.open_count ?? violations.length})`}>
          {violations.slice(0, 3).map((v, i) => (
            <View key={i} style={styles.listItem}>
              <Text style={[styles.listMain, { color: colors.floodWarn }]} numberOfLines={2}>
                {v.violation || v.type || 'Violation'}
              </Text>
              <Text style={styles.listMeta}>{[v.type, yearOf(v.opened)].filter(Boolean).join(' · ')}</Text>
            </View>
          ))}
        </Block>
      )}

      {sources > 0 && (
        <Text style={styles.provenance}>
          Sourced live from {sources} Miami-Dade county datasets. Public records, review with a professional.
        </Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing['2xl'], gap: spacing.sm },
  block: {
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper,
    borderRadius: radius.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  blockTitle: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.ink, marginBottom: spacing.sm },
  blockBody: { gap: 7 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  rowLabel: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkFaint, flexShrink: 0 },
  rowValue: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink, flex: 1, textAlign: 'right' },
  listItem: { paddingVertical: 3 },
  listMain: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink },
  listMeta: { fontFamily: fonts.sans, fontSize: 11.5, color: colors.inkFaint, marginTop: 1 },
  loadingBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  loadingText: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  errText: { fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 18, color: colors.floodWarn },
  provenance: { fontFamily: fonts.sans, fontSize: 11.5, lineHeight: 16, color: colors.inkFaint, marginTop: 2, paddingHorizontal: spacing.xs },
})
