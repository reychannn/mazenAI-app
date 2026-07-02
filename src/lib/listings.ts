// Browse-home listings. Real Miami-Dade addresses + coordinates, with flood
// zones fetched live from FEMA (build time). Unit-level facts (beds/HOA/price)
// are realistic seeded values per plan.md (fields the API does not reliably
// return are seeded). On selection we still call the live property-lookup to
// refresh folio + parcel + flood, so the chosen property carries real data.

export interface Listing {
  id: string
  address: string
  city: string
  zip: string
  area: string
  img: string
  price: number
  beds: number
  baths: number
  sqft: number
  hoa: number
  year_built: number
  type: string
  flood_zone: string
  flood_sfha: boolean
  base_flood_elev: number | null
  lat: number
  lng: number
}

const U = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=70`

export const LISTINGS: Listing[] = [
  {
    id: 'brickell-1425', address: '1425 Brickell Ave', city: 'Miami', zip: '33131', area: 'Brickell',
    img: U('1545324418-cc1a3fa10c00'), price: 489000, beds: 2, baths: 2, sqft: 1180, hoa: 980,
    year_built: 2003, type: 'Condominium', flood_zone: 'AE', flood_sfha: true, base_flood_elev: 11,
    lat: 25.75912, lng: -80.19247,
  },
  {
    id: 'edgewater-2020', address: '2020 N Bayshore Dr', city: 'Miami', zip: '33137', area: 'Edgewater',
    img: U('1512917774080-9991f1c4c750'), price: 465000, beds: 2, baths: 2, sqft: 1075, hoa: 890,
    year_built: 2007, type: 'Condominium', flood_zone: 'VE', flood_sfha: true, base_flood_elev: 11,
    lat: 25.79644, lng: -80.18722,
  },
  {
    id: 'gables-ponce', address: '2000 Ponce De Leon Blvd', city: 'Coral Gables', zip: '33134', area: 'Coral Gables',
    img: U('1600596542815-ffad4c1539a9'), price: 520000, beds: 2, baths: 2, sqft: 1320, hoa: 610,
    year_built: 2016, type: 'Condominium', flood_zone: 'X', flood_sfha: false, base_flood_elev: null,
    lat: 25.75444, lng: -80.25885,
  },
  {
    id: 'brickell-1060', address: '1060 Brickell Ave', city: 'Miami', zip: '33131', area: 'Brickell',
    img: U('1560448204-e02f11c3d0e2'), price: 415000, beds: 1, baths: 1, sqft: 780, hoa: 720,
    year_built: 2008, type: 'Condominium', flood_zone: 'AE', flood_sfha: true, base_flood_elev: 12,
    lat: 25.76307, lng: -80.19157,
  },
  {
    id: 'wynwood-3401', address: '3401 NE 1st Ave', city: 'Miami', zip: '33137', area: 'Wynwood / Edgewater',
    img: U('1502672260266-1c1ef2d93688'), price: 398000, beds: 1, baths: 1, sqft: 720, hoa: 540,
    year_built: 2019, type: 'Condominium', flood_zone: 'X', flood_sfha: false, base_flood_elev: null,
    lat: 25.80833, lng: -80.19262,
  },
  {
    id: 'downtown-244', address: '244 Biscayne Blvd', city: 'Miami', zip: '33132', area: 'Downtown',
    img: U('1493809842364-78817add7ffb'), price: 360000, beds: 0, baths: 1, sqft: 620, hoa: 650,
    year_built: 2008, type: 'Condominium', flood_zone: 'AE', flood_sfha: true, base_flood_elev: 9,
    lat: 25.77684, lng: -80.18822,
  },
  {
    id: 'grove-2645', address: '2645 S Bayshore Dr', city: 'Miami', zip: '33133', area: 'Coconut Grove',
    img: U('1600585154340-be6161a56a0c'), price: 610000, beds: 2, baths: 2, sqft: 1240, hoa: 1120,
    year_built: 2005, type: 'Condominium', flood_zone: 'AE', flood_sfha: true, base_flood_elev: 12,
    lat: 25.73126, lng: -80.23522,
  },
  {
    id: 'doral-5350', address: '5350 NW 84th Ave', city: 'Doral', zip: '33166', area: 'Doral',
    img: U('1522708323590-d24dbb6b0267'), price: 455000, beds: 3, baths: 2, sqft: 1480, hoa: 430,
    year_built: 2014, type: 'Condominium', flood_zone: 'X', flood_sfha: false, base_flood_elev: null,
    lat: 25.8207, lng: -80.33462,
  },
]

export const listingById = (id: string): Listing | undefined => LISTINGS.find((l) => l.id === id)

export const floodIsHigh = (zone: string | null | undefined): boolean =>
  /^A|^V/.test((zone ?? '').toUpperCase())
