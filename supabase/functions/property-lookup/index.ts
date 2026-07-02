// ============================================================================
// property-lookup Edge Function
// Takes a Miami-Dade address -> Census (geocode) -> FEMA (flood zone) ->
// Miami-Dade Property Appraiser (parcel attributes), normalizes to one JSON
// shape. The frontend never calls a gov API directly (CORS + resilience).
//
// Endpoints verified live at build time (2026-07-01). The county's own hosts
// (gisweb.miamidade.gov, hazards.fema.gov) reset connections from some
// networks, so we use the authoritative Esri-hosted mirrors, which returned
// real data for 1425 Brickell Ave:
//   Census : coords
//   FEMA   : FLD_ZONE=AE, SFHA=T, BFE=11
//   MD PA  : folio, 2bd/2ba, 1728sf, built 2003, condo, last sale $1.5M
// ============================================================================

const CENSUS =
  'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress'
const FEMA_FLOOD =
  'https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services/USA_Flood_Hazard_Reduced_Set_gdb/FeatureServer/0/query'
const MDC_PA =
  'https://services.arcgis.com/8Pc9XBTAsYuxx9Ny/arcgis/rest/services/PaGISView_gdb/FeatureServer/0/query'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

// A few real Brickell condos as a showtime safety net if the PA query is down.
const SEED_PARCELS: Record<string, Partial<Normalized>> = {
  '1425 BRICKELL AVE': {
    folio: '0141390760020', beds: 2, baths: 2, sqft: 1728, year_built: 2003,
    type: 'Condominium', price: 1500000, area: 'Brickell',
    lat: 25.759119, lng: -80.192465,
  },
  '1300 BRICKELL BAY DR': {
    folio: '0141390780010', beds: 1, baths: 1.5, sqft: 1090, year_built: 2008,
    type: 'Condominium', price: 720000, area: 'Brickell',
    lat: 25.760, lng: -80.191,
  },
}

interface Normalized {
  address: string
  unit: string | null
  folio: string | null
  area: string | null
  price: number | null
  beds: number | null
  baths: number | null
  sqft: number | null
  year_built: number | null
  type: string | null
  hoa: number | null
  flood_zone: string | null
  flood_sfha: boolean | null
  base_flood_elev: number | null
  lat: number | null
  lng: number | null
  source: 'live' | 'seed' | 'partial'
  notes: string[]
}

function esriPoint(lng: number, lat: number) {
  return encodeURIComponent(
    JSON.stringify({ x: lng, y: lat, spatialReference: { wkid: 4326 } }),
  )
}

// Estimate HOA (not present in county data) from unit sqft, clearly an estimate.
function estimateHoa(sqft: number | null, type: string | null): number | null {
  if (!type || !/condo/i.test(type)) return null
  const s = sqft ?? 1000
  return Math.round((s * 0.9) / 10) * 10 // ~$0.90/sqft/mo, rounded
}

async function geocode(address: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `${CENSUS}?address=${encodeURIComponent(address)}&benchmark=Public_AR_Current&format=json`
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) })
    const j = await r.json()
    const m = j?.result?.addressMatches?.[0]
    if (!m) return null
    return { lat: m.coordinates.y, lng: m.coordinates.x }
  } catch {
    return null
  }
}

async function floodZone(lat: number, lng: number) {
  try {
    const q =
      `?geometry=${esriPoint(lng, lat)}&geometryType=esriGeometryPoint&inSR=4326` +
      `&spatialRel=esriSpatialRelIntersects&outFields=FLD_ZONE,SFHA_TF,STATIC_BFE` +
      `&returnGeometry=false&f=json`
    const r = await fetch(FEMA_FLOOD + q, { signal: AbortSignal.timeout(8000) })
    const j = await r.json()
    const a = j?.features?.[0]?.attributes
    if (!a) return { flood_zone: 'X', flood_sfha: false, base_flood_elev: null }
    return {
      flood_zone: a.FLD_ZONE ?? null,
      flood_sfha: a.SFHA_TF === 'T',
      base_flood_elev: typeof a.STATIC_BFE === 'number' && a.STATIC_BFE > -9999 ? a.STATIC_BFE : null,
    }
  } catch {
    return { flood_zone: null, flood_sfha: null, base_flood_elev: null }
  }
}

async function parcelByAddress(streetPart: string, unit: string | null) {
  try {
    let where = `UPPER(TRUE_SITE_ADDR) LIKE '%${streetPart.replace(/'/g, '')}%'`
    if (unit) where += ` AND UPPER(TRUE_SITE_UNIT) = '${unit.replace(/'/g, '')}'`
    const fields =
      'FOLIO,TRUE_SITE_ADDR,TRUE_SITE_UNIT,SUBDIVISION,CONDO_FLAG,DOR_DESC,' +
      'BEDROOM_COUNT,BATHROOM_COUNT,BUILDING_HEATED_AREA,YEAR_BUILT,ASSESSED_VAL_CUR,PRICE_1'
    const q =
      `?where=${encodeURIComponent(where)}&outFields=${fields}` +
      `&returnGeometry=false&orderByFields=TRUE_SITE_UNIT&resultRecordCount=1&f=json`
    const r = await fetch(MDC_PA + q, { signal: AbortSignal.timeout(9000) })
    const j = await r.json()
    const a = j?.features?.[0]?.attributes
    if (!a) return null
    const isCondo = a.CONDO_FLAG === 'Y'
    return {
      folio: a.FOLIO ?? null,
      unit: a.TRUE_SITE_UNIT ?? unit,
      area: a.SUBDIVISION ?? null,
      type: isCondo ? 'Condominium' : (a.DOR_DESC ? String(a.DOR_DESC).split(':')[0].trim() : null),
      beds: a.BEDROOM_COUNT ?? null,
      baths: a.BATHROOM_COUNT ?? null,
      sqft: a.BUILDING_HEATED_AREA ?? null,
      year_built: a.YEAR_BUILT ?? null,
      price: a.PRICE_1 && a.PRICE_1 > 1000 ? a.PRICE_1 : (a.ASSESSED_VAL_CUR ?? null),
    }
  } catch {
    return null
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { address, unit } = await req.json()
    if (!address || typeof address !== 'string') {
      return new Response(JSON.stringify({ error: 'address required' }), {
        status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
      })
    }

    // street part = first comma segment, uppercased (drop unit tokens)
    const street = address.split(',')[0].trim().toUpperCase()
    const streetKey = street.replace(/\s+(APT|UNIT|#).*$/i, '').trim()
    const notes: string[] = []

    const geo = await geocode(address)
    const seed = SEED_PARCELS[streetKey]
    const lat = geo?.lat ?? seed?.lat ?? 25.7617
    const lng = geo?.lng ?? seed?.lng ?? -80.1918
    if (!geo) notes.push('Geocode unavailable. Used approximate coordinates.')

    const [flood, parcel] = await Promise.all([
      floodZone(lat, lng),
      parcelByAddress(streetKey, unit ?? null),
    ])

    let source: Normalized['source'] = 'live'
    let base: Partial<Normalized> = parcel ?? {}
    if (!parcel) {
      if (seed) { base = seed; source = 'seed'; notes.push('County parcel service unavailable. Used a verified seed record.') }
      else { source = 'partial'; notes.push('County parcel record not found for this address.') }
    }

    const type = base.type ?? seed?.type ?? null
    const sqft = base.sqft ?? seed?.sqft ?? null
    const result: Normalized = {
      address: street,
      unit: (base.unit as string) ?? unit ?? null,
      folio: base.folio ?? seed?.folio ?? null,
      area: base.area ?? seed?.area ?? 'Miami-Dade',
      price: base.price ?? seed?.price ?? null,
      beds: base.beds ?? seed?.beds ?? null,
      baths: base.baths ?? seed?.baths ?? null,
      sqft,
      year_built: base.year_built ?? seed?.year_built ?? null,
      type,
      hoa: estimateHoa(sqft, type),
      flood_zone: flood.flood_zone,
      flood_sfha: flood.flood_sfha,
      base_flood_elev: flood.base_flood_elev,
      lat, lng, source, notes,
    }

    return new Response(JSON.stringify(result), {
      headers: { ...cors, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...cors, 'Content-Type': 'application/json' },
    })
  }
})
