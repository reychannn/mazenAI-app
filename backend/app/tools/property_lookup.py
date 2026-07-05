"""Property intelligence lookup — Python port of the former Supabase edge function
`property-lookup`. One Miami-Dade address -> Census (geocode) -> FEMA (flood zone)
-> Miami-Dade Property Appraiser (parcel attributes), normalized to one dict.

Uses the authoritative Esri-hosted mirrors (the county's own hosts reset
connections from some networks). A small seed map is the showtime safety net if
the PA query is down. Returns `source` in {"live","seed","partial"} + notes.
"""
from __future__ import annotations

import json
import re
from typing import Any, Optional

import httpx

from . import miami_dade

CENSUS = "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress"
FEMA_FLOOD = (
    "https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services/"
    "USA_Flood_Hazard_Reduced_Set_gdb/FeatureServer/0/query"
)
MDC_PA = (
    "https://services.arcgis.com/8Pc9XBTAsYuxx9Ny/arcgis/rest/services/"
    "PaGISView_gdb/FeatureServer/0/query"
)

SEED_PARCELS: dict[str, dict[str, Any]] = {
    "1425 BRICKELL AVE": {
        "folio": "0141390760020", "beds": 2, "baths": 2, "sqft": 1728,
        "year_built": 2003, "type": "Condominium", "price": 1500000,
        "area": "Brickell", "lat": 25.759119, "lng": -80.192465,
    },
    "1300 BRICKELL BAY DR": {
        "folio": "0141390780010", "beds": 1, "baths": 1.5, "sqft": 1090,
        "year_built": 2008, "type": "Condominium", "price": 720000,
        "area": "Brickell", "lat": 25.760, "lng": -80.191,
    },
}


def _esri_point(lng: float, lat: float) -> str:
    return json.dumps({"x": lng, "y": lat, "spatialReference": {"wkid": 4326}})


def _estimate_hoa(sqft: Optional[float], ptype: Optional[str]) -> Optional[int]:
    """HOA isn't in county data — estimate ~$0.90/sqft/mo for condos, clearly an estimate."""
    if not ptype or not re.search(r"condo", ptype, re.I):
        return None
    s = sqft or 1000
    return round((s * 0.9) / 10) * 10


def _geocode(client: httpx.Client, address: str) -> Optional[dict[str, float]]:
    try:
        r = client.get(
            CENSUS,
            params={"address": address, "benchmark": "Public_AR_Current", "format": "json"},
            timeout=8.0,
        )
        matches = r.json().get("result", {}).get("addressMatches", [])
        if not matches:
            return None
        c = matches[0]["coordinates"]
        return {"lat": c["y"], "lng": c["x"]}
    except Exception:
        return None


def _flood_zone(client: httpx.Client, lat: float, lng: float) -> dict[str, Any]:
    try:
        r = client.get(
            FEMA_FLOOD,
            params={
                "geometry": _esri_point(lng, lat),
                "geometryType": "esriGeometryPoint",
                "inSR": "4326",
                "spatialRel": "esriSpatialRelIntersects",
                "outFields": "FLD_ZONE,SFHA_TF,STATIC_BFE",
                "returnGeometry": "false",
                "f": "json",
            },
            timeout=8.0,
        )
        features = r.json().get("features", [])
        if not features:
            return {"flood_zone": "X", "flood_sfha": False, "base_flood_elev": None}
        a = features[0]["attributes"]
        bfe = a.get("STATIC_BFE")
        return {
            "flood_zone": a.get("FLD_ZONE"),
            "flood_sfha": a.get("SFHA_TF") == "T",
            "base_flood_elev": bfe if isinstance(bfe, (int, float)) and bfe > -9999 else None,
        }
    except Exception:
        return {"flood_zone": None, "flood_sfha": None, "base_flood_elev": None}


def _parcel_by_address(client: httpx.Client, street: str, unit: Optional[str]) -> Optional[dict[str, Any]]:
    try:
        where = f"UPPER(TRUE_SITE_ADDR) LIKE '%{street.replace(chr(39), '')}%'"
        if unit:
            where += f" AND UPPER(TRUE_SITE_UNIT) = '{unit.replace(chr(39), '')}'"
        fields = (
            "FOLIO,TRUE_SITE_ADDR,TRUE_SITE_UNIT,SUBDIVISION,CONDO_FLAG,DOR_DESC,"
            "BEDROOM_COUNT,BATHROOM_COUNT,BUILDING_HEATED_AREA,YEAR_BUILT,"
            "ASSESSED_VAL_CUR,PRICE_1"
        )
        r = client.get(
            MDC_PA,
            params={
                "where": where, "outFields": fields, "returnGeometry": "false",
                "orderByFields": "TRUE_SITE_UNIT", "resultRecordCount": "1", "f": "json",
            },
            timeout=9.0,
        )
        features = r.json().get("features", [])
        if not features:
            return None
        a = features[0]["attributes"]
        is_condo = a.get("CONDO_FLAG") == "Y"
        dor = a.get("DOR_DESC")
        price_1 = a.get("PRICE_1")
        return {
            "folio": a.get("FOLIO"),
            "unit": a.get("TRUE_SITE_UNIT") or unit,
            "area": a.get("SUBDIVISION"),
            "type": "Condominium" if is_condo else (str(dor).split(":")[0].strip() if dor else None),
            "beds": a.get("BEDROOM_COUNT"),
            "baths": a.get("BATHROOM_COUNT"),
            "sqft": a.get("BUILDING_HEATED_AREA"),
            "year_built": a.get("YEAR_BUILT"),
            "price": price_1 if price_1 and price_1 > 1000 else a.get("ASSESSED_VAL_CUR"),
        }
    except Exception:
        return None


def lookup_property(address: str, unit: Optional[str] = None, enrich: bool = True) -> dict[str, Any]:
    """Resolve one address to a normalized property record. Never raises on
    upstream failure — degrades to seed/partial with notes. When ``enrich`` is
    set, attaches an ``intelligence`` bundle of Miami-Dade county layers
    (zoning, permits, hazards, ownership, environmental, code violations)."""
    if not address or not isinstance(address, str):
        raise ValueError("address required")

    street = address.split(",")[0].strip().upper()
    street_key = re.sub(r"\s+(APT|UNIT|#).*$", "", street, flags=re.I).strip()
    notes: list[str] = []

    with httpx.Client() as client:
        geo = _geocode(client, address)
        seed = SEED_PARCELS.get(street_key)
        lat = (geo or {}).get("lat") or (seed or {}).get("lat") or 25.7617
        lng = (geo or {}).get("lng") or (seed or {}).get("lng") or -80.1918
        if not geo:
            notes.append("Geocode unavailable. Used approximate coordinates.")

        flood = _flood_zone(client, lat, lng)
        parcel = _parcel_by_address(client, street_key, unit)

    source = "live"
    base: dict[str, Any] = parcel or {}
    if not parcel:
        if seed:
            base, source = seed, "seed"
            notes.append("County parcel service unavailable. Used a verified seed record.")
        else:
            source = "partial"
            notes.append("County parcel record not found for this address.")

    ptype = base.get("type") or (seed or {}).get("type")
    sqft = base.get("sqft") or (seed or {}).get("sqft")
    result = {
        "address": street,
        "unit": base.get("unit") or unit,
        "folio": base.get("folio") or (seed or {}).get("folio"),
        "area": base.get("area") or (seed or {}).get("area") or "Miami-Dade",
        "price": base.get("price") or (seed or {}).get("price"),
        "beds": base.get("beds") or (seed or {}).get("beds"),
        "baths": base.get("baths") or (seed or {}).get("baths"),
        "sqft": sqft,
        "year_built": base.get("year_built") or (seed or {}).get("year_built"),
        "type": ptype,
        "hoa": _estimate_hoa(sqft, ptype),
        "flood_zone": flood["flood_zone"],
        "flood_sfha": flood["flood_sfha"],
        "base_flood_elev": flood["base_flood_elev"],
        "lat": lat,
        "lng": lng,
        "source": source,
        "notes": notes,
    }

    if enrich:
        try:
            intel = miami_dade.enrich(result)
            if intel:
                result["intelligence"] = intel
                # County flood zone can fill a gap FEMA left blank.
                if result["flood_zone"] is None:
                    result["flood_zone"] = intel.get("hazards", {}).get("county_flood_zone")
        except Exception:
            notes.append("County intelligence layers unavailable.")

    return result
