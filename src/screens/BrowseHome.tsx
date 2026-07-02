import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useJourney } from '../journey/useJourney'
import { PageHeader } from '../components/Shell'
import { ListingCard } from '../components/ListingCard'
import { JourneyRoute } from '../components/JourneyRoute'
import { EmptyState } from '../components/EmptyState'
import { LISTINGS, type Listing } from '../lib/listings'
import { computeFit } from '../lib/fit'
import { profileComplete } from '../journey/requirements'
import type { Profile } from '../lib/types'

const HERO_IMG =
  'https://images.unsplash.com/photo-1535498730771-e735b998cd64?auto=format&fit=crop&w=1900&q=80'

function sortByFit(items: Listing[], profile: Profile | null): Listing[] {
  return items.slice().sort((a, b) => (computeFit(profile, b)?.score ?? 0) - (computeFit(profile, a)?.score ?? 0))
}

// Signature tags for the top few cards (north-star: Best fit / Newer build / Best value).
function tagsFor(items: Listing[]): Record<string, string> {
  const t: Record<string, string> = {}
  if (items[0]) t[items[0].id] = 'Best fit'
  const newest = items.filter((l) => !t[l.id]).sort((a, b) => b.year_built - a.year_built)[0]
  if (newest) t[newest.id] = 'Newer build'
  const value = items.filter((l) => !t[l.id]).sort((a, b) => a.price - b.price)[0]
  if (value) t[value.id] = 'Best value'
  return t
}

export function BrowseHome({ search = false }: { search?: boolean }) {
  const { data } = useJourney()
  const nav = useNavigate()
  const profile = data.profile
  const hasProfile = profileComplete(profile)

  return search
    ? <SearchResults profile={profile} hasProfile={hasProfile} />
    : <Home profile={profile} hasProfile={hasProfile} nav={nav} />
}

// ---- Home: hero + search + listings + journey preview ----------------------
function Home({ profile, hasProfile, nav }: { profile: Profile | null; hasProfile: boolean; nav: ReturnType<typeof useNavigate> }) {
  const [price, setPrice] = useState('')
  const [beds, setBeds] = useState('')

  const sorted = useMemo(() => sortByFit(LISTINGS, profile), [profile])
  const shown = sorted.slice(0, 6)
  const tags = useMemo(() => tagsFor(sorted), [sorted])

  const runSearch = () => {
    const p = new URLSearchParams()
    if (price) p.set('max', price)
    if (beds) p.set('beds', beds)
    nav(`/search?${p.toString()}`)
  }
  const chip = (params: Record<string, string>) => {
    const p = new URLSearchParams(params)
    nav(`/search?${p.toString()}`)
  }

  return (
    <>
      {/* hero */}
      <header className="relative isolate flex min-h-[620px] items-center overflow-hidden">
        <img src={HERO_IMG} alt="Miami skyline at dusk over the water" referrerPolicy="no-referrer"
          className="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#071a2e]/40 via-[#071a2e]/60 to-[#071a2e]/90" />
        <div className="mx-auto w-full max-w-app px-5 pb-16 pt-[128px] text-center">
          <div className="mb-4 text-[13px] font-bold uppercase tracking-[0.14em] text-teal">Miami-Dade, Florida</div>
          <h1 className="mx-auto font-display text-[clamp(38px,6vw,66px)] font-normal leading-[1.05] text-white">
            Find a home you can<br /><em className="italic text-[#8fe3d8]">actually close on.</em>
          </h1>
          <p className="mx-auto mt-5 max-w-[620px] text-[clamp(16px,2vw,19px)] text-white/80">
            Homes matched to your situation, flood risk and financing up front. See your real fit before you fall in love.
          </p>

          {/* centered search bar */}
          <div className="mx-auto mt-9 flex max-w-[760px] flex-col gap-1.5 rounded-[18px] bg-white p-2 shadow-search sm:flex-row sm:items-stretch">
            <div className="flex flex-1 flex-col justify-center rounded-xl px-4 py-2.5 text-left">
              <span className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">Location</span>
              <span className="text-[16px] font-semibold text-ink">Miami-Dade, FL</span>
            </div>
            <div className="flex flex-1 flex-col justify-center rounded-xl px-4 py-2.5 text-left sm:border-l sm:border-line">
              <span className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">Price</span>
              <select value={price} onChange={(e) => setPrice(e.target.value)}
                className="-ml-0.5 bg-transparent text-[16px] font-semibold text-ink outline-none">
                <option value="">Any price</option>
                <option value="420000">Up to $420k</option>
                <option value="490000">Up to $490k</option>
                <option value="600000">Up to $600k</option>
              </select>
            </div>
            <div className="flex flex-1 flex-col justify-center rounded-xl px-4 py-2.5 text-left sm:border-l sm:border-line">
              <span className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">Beds</span>
              <select value={beds} onChange={(e) => setBeds(e.target.value)}
                className="-ml-0.5 bg-transparent text-[16px] font-semibold text-ink outline-none">
                <option value="">Any</option>
                <option value="1">1+</option>
                <option value="2">2+</option>
                <option value="3">3+</option>
              </select>
            </div>
            <button onClick={runSearch}
              className="flex h-[56px] items-center justify-center gap-2 self-center rounded-[13px] bg-teal px-7 font-bold text-ink transition-colors hover:bg-[#25c4b6]">
              Search
            </button>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {([
              { label: 'Condos in Brickell', p: { area: 'Brickell' } },
              { label: 'Low flood risk', p: { flood: 'low' } },
              { label: 'Under $500k', p: { max: '490000' } },
              { label: '2+ beds', p: { beds: '2' } },
            ] as { label: string; p: Record<string, string> }[]).map((c) => (
              <button key={c.label} onClick={() => chip(c.p)}
                className="rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-[13.5px] font-medium text-white transition-colors hover:bg-white/20">
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* listings */}
      <section className="mx-auto max-w-app px-5 pb-10 pt-[70px]">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            {hasProfile && <div className="mb-2 text-[12.5px] font-bold uppercase tracking-[0.12em] text-teal-600">Matched to your profile</div>}
            <h2 className="font-display text-[34px] text-ink">Homes for you</h2>
            <p className="mt-1 text-[15px] text-ink-soft">{shown.length} of {LISTINGS.length} matches in Miami-Dade{hasProfile ? ', sorted by fit' : ''}</p>
          </div>
          <button onClick={() => nav('/search')} className="flex items-center gap-1.5 text-[15px] font-semibold text-teal-600 hover:underline">
            See all matches →
          </button>
        </div>

        {!hasProfile && (
          <button onClick={() => nav('/profile')}
            className="mb-6 flex w-full items-center justify-between rounded-xl border border-line bg-surface px-4 py-3 text-left text-sm hover:bg-paper">
            <span className="text-ink-soft">Complete your profile to see your Fit score on every home.</span>
            <span className="font-semibold text-teal-600">Build profile →</span>
          </button>
        )}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((l) => <ListingCard key={l.id} listing={l} profile={profile} tag={tags[l.id]} />)}
        </div>
      </section>

      {/* journey preview */}
      <section className="mx-auto max-w-app px-5 pb-[90px] pt-2">
        <JourneyRoute />
      </section>
    </>
  )
}

// ---- Search results: filter header + grid ----------------------------------
function SearchResults({ profile, hasProfile }: { profile: Profile | null; hasProfile: boolean }) {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const max = params.get('max') ?? ''
  const beds = params.get('beds') ?? ''
  const area = params.get('area') ?? ''
  const flood = params.get('flood') ?? ''

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v); else p.delete(k)
    setParams(p)
  }

  const results = useMemo(() => {
    let items = LISTINGS.slice()
    if (q) { const t = q.toLowerCase(); items = items.filter((l) => l.address.toLowerCase().includes(t) || l.area.toLowerCase().includes(t)) }
    if (area) items = items.filter((l) => l.area.toLowerCase().includes(area.toLowerCase()))
    if (max) items = items.filter((l) => l.price <= Number(max))
    if (beds) items = items.filter((l) => l.beds >= Number(beds))
    if (flood === 'low') items = items.filter((l) => !/^A|^V/.test(l.flood_zone.toUpperCase()))
    return hasProfile ? sortByFit(items, profile) : items
  }, [q, area, max, beds, flood, hasProfile, profile])

  const tags = useMemo(() => tagsFor(results), [results])

  return (
    <>
      <PageHeader title="Search homes" subtitle={`${results.length} homes in Miami-Dade`} />

      <div className="mb-7 flex flex-col gap-2 rounded-xl border border-line bg-surface p-2.5 sm:flex-row">
        <input value={q} onChange={(e) => set('q', e.target.value)} placeholder="Search area or address"
          className="flex-1 rounded-lg px-3 py-2 text-sm outline-none" />
        <select value={beds} onChange={(e) => set('beds', e.target.value)} className="rounded-lg border border-line px-3 py-2 text-sm outline-none">
          <option value="">Any beds</option><option value="1">1+ bed</option><option value="2">2+ beds</option><option value="3">3+ beds</option>
        </select>
        <select value={max} onChange={(e) => set('max', e.target.value)} className="rounded-lg border border-line px-3 py-2 text-sm outline-none">
          <option value="">Any price</option><option value="420000">Under $420k</option><option value="490000">Under $490k</option><option value="600000">Under $600k</option>
        </select>
        <select value={flood} onChange={(e) => set('flood', e.target.value)} className="rounded-lg border border-line px-3 py-2 text-sm outline-none">
          <option value="">Any flood</option><option value="low">Low flood only</option>
        </select>
      </div>

      {results.length === 0 ? (
        <EmptyState icon="🔍" title="No homes match these filters">Try widening the price or area.</EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((l) => <ListingCard key={l.id} listing={l} profile={profile} tag={tags[l.id]} />)}
        </div>
      )}
    </>
  )
}
