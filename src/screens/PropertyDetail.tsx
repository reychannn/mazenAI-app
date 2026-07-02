import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useJourney } from '../journey/useJourney'
import { PageHeader } from '../components/Shell'
import { EmptyState } from '../components/EmptyState'
import { Button } from '../components/Button'
import { Pill } from '../components/Pill'
import { listingById, floodIsHigh } from '../lib/listings'
import { money } from '../lib/api'
import { computeFit } from '../lib/fit'

export function PropertyDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data, selectListing, mode } = useJourney()
  const listing = id ? listingById(id) : undefined
  const [busy, setBusy] = useState(false)

  if (!listing) {
    return (
      <>
        <PageHeader title="Home not found" />
        <EmptyState icon="🏙️" title="That listing is not available"
          action={<Button onClick={() => nav('/')}>Back to homes</Button>} />
      </>
    )
  }

  const fit = computeFit(data.profile, listing)
  const high = floodIsHigh(listing.flood_zone)
  const alreadySelected = mode === 'transaction' && data.property?.address === listing.address

  const select = async () => {
    setBusy(true)
    await selectListing(listing)
    setBusy(false)
    nav('/ready')
  }

  return (
    <>
      <button onClick={() => nav(-1)} className="mb-3 text-sm font-medium text-ink-soft hover:text-ink">← Back</button>

      <div className="card overflow-hidden p-0">
        <div className="relative aspect-[16/9] w-full bg-paper">
          <img src={listing.img} alt={listing.address} className="h-full w-full object-cover"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }} />
          <span className={`absolute left-4 top-4 rounded-full px-3 py-1 text-xs font-semibold text-white ${high ? 'bg-floodwarn' : 'bg-floodok'}`}>
            {high ? `Flood zone ${listing.flood_zone}` : `Low flood · ${listing.flood_zone}`}
          </span>
          {fit && (
            <span className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-teal px-3 py-1 text-sm font-semibold text-white shadow-lift">
              Fit <span className="tnum">{fit.score}</span>
            </span>
          )}
        </div>

        <div className="p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-[28px] font-normal text-ink">{listing.address}</h1>
              <p className="text-sm text-ink-soft">{listing.area} · {listing.city}, FL {listing.zip}</p>
            </div>
            <div className="tnum text-2xl font-bold text-ink">{money(listing.price)}</div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Fact label="Beds" value={listing.beds === 0 ? 'Studio' : String(listing.beds)} />
            <Fact label="Baths" value={String(listing.baths)} />
            <Fact label="Sq ft" value={listing.sqft.toLocaleString()} />
            <Fact label="HOA / mo" value={money(listing.hoa)} />
            <Fact label="Year built" value={String(listing.year_built)} />
            <Fact label="Type" value={listing.type} />
            <Fact label="Flood zone" value={listing.flood_zone} />
            <Fact label="Est. flood" value={high ? 'Required' : 'Optional'} />
          </div>

          {/* Why this fits (factors, not verdicts) */}
          <div className="mt-6 rounded-xl border border-line bg-paper p-4">
            <div className="mb-2 flex items-center gap-2">
              <h3 className="font-semibold text-ink">Why this fits you</h3>
              {fit && <Pill variant="teal">Fit {fit.score}</Pill>}
            </div>
            {fit ? (
              <ul className="space-y-1.5 text-sm text-ink-soft">
                {fit.reasons.map((r, i) => <li key={i} className="flex gap-2"><span className="text-teal">•</span>{r}</li>)}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">
                Complete your profile to see how this home fits your budget, flood tolerance, and timeline.
              </p>
            )}
            <p className="mt-2 text-xs text-ink-faint">Factors to review with a professional, not conclusions.</p>
          </div>

          <div className="mt-6 flex flex-col items-start gap-2">
            {alreadySelected ? (
              <Button onClick={() => nav('/ready')}>Continue your journey →</Button>
            ) : (
              <>
                <Button onClick={select} disabled={busy}>{busy ? 'Preparing your journey' : 'Select this property'}</Button>
                <span className="text-xs text-ink-faint">You can change this later.</span>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-paper p-3">
      <div className="text-[11px] uppercase tracking-wide text-ink-faint">{label}</div>
      <div className="tnum mt-0.5 font-semibold text-ink">{value}</div>
    </div>
  )
}
