import { useNavigate } from 'react-router-dom'
import type { Listing } from '../lib/listings'
import { floodIsHigh } from '../lib/listings'
import { money } from '../lib/api'
import { computeFit } from '../lib/fit'
import type { Profile } from '../lib/types'

// Listing card in the north-star language: photo with a corner tag, a flood
// badge, and a dark Fit pill; a clean price / address / facts body.
export function ListingCard({ listing, profile, tag }: { listing: Listing; profile: Profile | null; tag?: string }) {
  const nav = useNavigate()
  const fit = computeFit(profile, listing)
  const high = floodIsHigh(listing.flood_zone)

  return (
    <article
      onClick={() => nav(`/property/${listing.id}`)}
      className="card group cursor-pointer overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-card"
    >
      <div className="relative aspect-[16/11] w-full overflow-hidden bg-[#dfe6ea]">
        <img
          src={listing.img} alt={listing.address} loading="lazy" referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden' }}
        />
        {tag && (
          <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-ink">
            <span className="text-teal-600">◆</span>{tag}
          </span>
        )}
        <span className={`absolute right-3 top-3 flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-bold backdrop-blur ${
          high ? 'bg-floodamberbg text-floodambertext' : 'bg-floodgreenbg text-floodgreentext'}`}>
          {high ? `Flood ${listing.flood_zone}` : 'Low flood'}
        </span>
        {fit && (
          <span className="absolute bottom-3 right-3 flex items-baseline gap-1.5 rounded-[10px] bg-ink/90 px-3 py-1.5 text-[13px] font-bold text-white">
            Fit <b className="num text-base text-teal">{fit.score}</b>
          </span>
        )}
      </div>
      <div className="p-[18px]">
        <div className="num text-[22px] font-extrabold tracking-tight text-ink">{money(listing.price)}</div>
        <div className="mt-1 text-[15.5px] font-semibold text-ink">{listing.address}</div>
        <div className="text-sm text-ink-soft">{listing.area} · Miami-Dade</div>
        <div className="mt-3.5 flex gap-4 border-t border-line pt-3.5 text-sm font-semibold text-ink">
          <span><span className="font-medium text-ink-soft">Beds</span> <b className="num">{listing.beds === 0 ? 'Studio' : listing.beds}</b></span>
          <span><span className="font-medium text-ink-soft">Baths</span> <b className="num">{listing.baths}</b></span>
          <span><span className="font-medium text-ink-soft">Sq ft</span> <b className="num">{listing.sqft.toLocaleString()}</b></span>
        </div>
      </div>
    </article>
  )
}
