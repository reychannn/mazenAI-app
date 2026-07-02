import type { PropertyRow } from '../lib/types'
import { money } from '../lib/api'
import { floodIsHigh } from '../lib/listings'
import { Pill } from './Pill'

// Compact property summary with the FEMA flood zone made prominent.
export function PropertyCard({ p }: { p: PropertyRow }) {
  const high = floodIsHigh(p.flood_zone)
  return (
    <div className="card p-5 fade-rise">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold text-ink">
            {p.address}{p.unit ? ` · ${p.unit}` : ''}
          </h3>
          <p className="text-sm text-ink-soft">
            {p.area ?? 'Miami-Dade'}{p.type ? ` · ${p.type}` : ''}{p.folio ? <> · Folio <span className="tnum">{p.folio}</span></> : null}
          </p>
        </div>
        <Pill variant={p.source === 'live' ? 'good' : 'neutral'}>
          {p.source === 'live' ? 'Live county data' : 'Record'}
        </Pill>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Price" value={money(p.price)} />
        <Stat label="Beds / baths" value={`${p.beds ?? '·'} / ${p.baths ?? '·'}`} />
        <Stat label="Sq ft" value={p.sqft ? p.sqft.toLocaleString() : '·'} />
        <Stat label="Year built" value={p.year_built ? String(p.year_built) : '·'} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className={`rounded-xl border p-4 ${high ? 'border-[#e7c9a0] bg-[#fdf6ea]' : 'border-[#c9e6d5] bg-[#eef7f1]'}`}>
          <div className="flex items-center gap-2">
            <span className="text-base">🌊</span>
            <span className="text-sm font-semibold text-ink">FEMA flood zone</span>
            <span className="ml-auto text-[11px] text-ink-faint">Live · FEMA NFHL</span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="tnum text-2xl font-bold text-ink">{p.flood_zone ?? '·'}</span>
            {high ? <Pill variant="floodwarn">Special Flood Hazard Area</Pill> : <Pill variant="floodok">Lower risk</Pill>}
          </div>
          {p.base_flood_elev != null && (
            <p className="mt-1 text-xs text-ink-soft">Base flood elevation about <span className="tnum">{p.base_flood_elev}</span> ft.</p>
          )}
        </div>

        <div className="rounded-xl border border-line p-4">
          <div className="text-sm font-semibold text-ink">Monthly cost inputs</div>
          <ul className="mt-1 space-y-0.5 text-sm text-ink-soft">
            <li>HOA: {p.hoa ? <><span className="tnum">{money(p.hoa)}</span>/mo (estimate)</> : '·'}</li>
            <li>Flood insurance: {high ? 'Required, quote needed' : 'Likely optional'}</li>
            <li className="text-xs text-ink-faint">Full all-in cost is reviewed with a lender.</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-paper p-3">
      <div className="text-[11px] uppercase tracking-wide text-ink-faint">{label}</div>
      <div className="tnum mt-0.5 font-semibold text-ink">{value}</div>
    </div>
  )
}
