"""Miami-Dade property intelligence — many free county layers, one enrichment pass.

Every layer here is a KEYLESS Esri REST service in the Miami-Dade ArcGIS org
(8Pc9XBTAsYuxx9Ny), verified against a live parcel. Point layers are queried by
lat/lng intersect; parcel-scoped layers (permits, violations, ownership) by folio.
Layers run concurrently with short timeouts; any single failure degrades to empty
rather than breaking the enrichment. Each result is provenance-stamped.

Scope mapping (section 4.2 ten intelligence layers):
  Ownership     -> PAGIS_VData_gdb (owner, parent folio)
  Tax/elevation -> PAGIS_VData_gdb (ground elevation), PaGISView (assessed) [base]
  Permit        -> miamidade_permit_data
  Flood         -> FEMA [base] + PAGIS_VData FZONE (county)
  Environmental -> WetlandBasin, CoastalConstructionControlLine, elevation
  HOA/Condo     -> condo flag [base]
  Insurance     -> HurricaneEvacZone, StormSurgePlanningZone, flood
  Location/Zoning-> MunicipalZone, Landuse, Municipalitypoly
  Compliance    -> Open_Building_Violations
"""
from __future__ import annotations

import json
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Any, Optional

import httpx

_ORG = "https://services.arcgis.com/8Pc9XBTAsYuxx9Ny/arcgis/rest/services"
_TIMEOUT = 7.0


def _point(lng: float, lat: float) -> str:
    return json.dumps({"x": lng, "y": lat, "spatialReference": {"wkid": 4326}})


def _query(service: str, params: dict[str, Any]) -> list[dict[str, Any]]:
    """Query one FeatureServer layer 0; return attribute rows (empty on failure)."""
    url = f"{_ORG}/{service}/FeatureServer/0/query"
    base = {"returnGeometry": "false", "f": "json"}
    try:
        with httpx.Client() as client:
            r = client.get(url, params={**base, **params}, timeout=_TIMEOUT)
            r.raise_for_status()
            feats = r.json().get("features", [])
        return [f.get("attributes", {}) for f in feats]
    except Exception:
        return []


def _at_point(service: str, lat: float, lng: float, out_fields: str, distance: Optional[int] = None) -> list[dict[str, Any]]:
    params: dict[str, Any] = {
        "geometry": _point(lng, lat),
        "geometryType": "esriGeometryPoint",
        "inSR": "4326",
        "spatialRel": "esriSpatialRelIntersects",
        "outFields": out_fields,
    }
    if distance is not None:
        params["distance"] = distance
        params["units"] = "esriSRUnit_Meter"
    return _query(service, params)


# --------------------------------------------------------------------------- #
# Individual layers
# --------------------------------------------------------------------------- #
def zoning(lat: float, lng: float) -> dict[str, Any]:
    rows = _at_point("MunicipalZone_gdb", lat, lng, "MUNICNAME,ZONE,ZONEDESC,GENRLLUTYPE,MAXHEIGHT,FAR,DENSITY,MIXUSE")
    a = rows[0] if rows else {}
    return {"municipality": a.get("MUNICNAME"), "zone": a.get("ZONE"), "zone_desc": a.get("ZONEDESC"),
            "general_use": a.get("GENRLLUTYPE"), "max_height": a.get("MAXHEIGHT"), "far": a.get("FAR"),
            "mixed_use": a.get("MIXUSE")}


def land_use(lat: float, lng: float) -> dict[str, Any]:
    rows = _at_point("Landuse_gdb", lat, lng, "DESCRIPTION")
    return {"description": rows[0].get("DESCRIPTION") if rows else None}


def municipality(lat: float, lng: float) -> dict[str, Any]:
    rows = _at_point("Municipalitypoly_gdb", lat, lng, "NAME,FIPSCODE")
    a = rows[0] if rows else {}
    return {"name": a.get("NAME"), "fips": a.get("FIPSCODE")}


def hurricane_evac(lat: float, lng: float) -> dict[str, Any]:
    rows = _at_point("HurricaneEvacZone_gdb", lat, lng, "CATEGORY,ZONEID")
    a = rows[0] if rows else {}
    return {"category": a.get("CATEGORY"), "zone": a.get("ZONEID")}


def storm_surge(lat: float, lng: float) -> dict[str, Any]:
    rows = _at_point("StormSurgePlanningZone_Multipart", lat, lng, "ZONEID")
    return {"zone": rows[0].get("ZONEID") if rows else None}


def wetlands(lat: float, lng: float) -> dict[str, Any]:
    rows = _at_point("WetlandBasin_gdb", lat, lng, "NAME")
    return {"in_wetland": bool(rows), "basin": rows[0].get("NAME") if rows else None}


def cccl_nearby(lat: float, lng: float, meters: int = 500) -> dict[str, Any]:
    rows = _at_point("CoastalConstructionControlLine_gdb", lat, lng, "OBJECTID", distance=meters)
    return {"near_cccl": bool(rows), "within_m": meters if rows else None}


def ownership(folio: str) -> dict[str, Any]:
    rows = _query("PAGIS_VData_gdb", {"where": f"FOLIO='{folio}'",
                  "outFields": "TRUE_OWNER1,TRUE_OWNER2,PARENT_FOLIO,FZONE,ZONESUBTY,DEM_Elev"})
    a = rows[0] if rows else {}
    owners = [o for o in (a.get("TRUE_OWNER1"), a.get("TRUE_OWNER2")) if o]
    return {"owners": owners, "parent_folio": a.get("PARENT_FOLIO"),
            "county_flood_zone": a.get("FZONE"), "flood_subtype": a.get("ZONESUBTY"),
            "ground_elev_ft": a.get("DEM_Elev")}


def permits(folio: str, parent_folio: Optional[str] = None) -> dict[str, Any]:
    where = f"FolioNumber='{folio}'"
    if parent_folio:
        where = f"({where} OR FolioNumber='{parent_folio}')"
    rows = _query("miamidade_permit_data", {"where": where,
                  "outFields": "PermitNumber,PermitType,ApplicationTypeDescription,ProposedUseDescription,PermitIssuedDate,EstimatedValue",
                  "orderByFields": "PermitIssuedDate DESC", "resultRecordCount": "10"})
    recent = [{"number": r.get("PermitNumber"), "type": r.get("PermitType"),
               "description": r.get("ApplicationTypeDescription"), "use": r.get("ProposedUseDescription"),
               "issued": r.get("PermitIssuedDate"), "value": r.get("EstimatedValue")} for r in rows]
    return {"count": len(recent), "recent": recent}


def code_violations(folio: str) -> dict[str, Any]:
    rows = _query("Open_Building_Violations", {"where": f"FOLIO='{folio}'",
                  "outFields": "CASE_NUM,CASE_TYPE,VIOL_NAME,OPEN_DATE", "resultRecordCount": "10"})
    items = [{"case": r.get("CASE_NUM"), "type": r.get("CASE_TYPE"),
              "violation": r.get("VIOL_NAME"), "opened": r.get("OPEN_DATE")} for r in rows]
    return {"open_count": len(items), "items": items}


# --------------------------------------------------------------------------- #
# Enrichment pass
# --------------------------------------------------------------------------- #
def enrich(base: dict[str, Any]) -> dict[str, Any]:
    """Given a base lookup (needs lat/lng and, ideally, folio), fetch every county
    layer concurrently and return a structured `intelligence` dict. Never raises."""
    lat, lng = base.get("lat"), base.get("lng")
    folio = base.get("folio")
    if lat is None or lng is None:
        return {}

    tasks: dict[str, Any] = {}
    with ThreadPoolExecutor(max_workers=10) as ex:
        tasks["zoning"] = ex.submit(zoning, lat, lng)
        tasks["land_use"] = ex.submit(land_use, lat, lng)
        tasks["municipality"] = ex.submit(municipality, lat, lng)
        tasks["hurricane_evac"] = ex.submit(hurricane_evac, lat, lng)
        tasks["storm_surge"] = ex.submit(storm_surge, lat, lng)
        tasks["wetlands"] = ex.submit(wetlands, lat, lng)
        tasks["cccl"] = ex.submit(cccl_nearby, lat, lng)
        if folio:
            tasks["ownership"] = ex.submit(ownership, folio)
            tasks["permits"] = ex.submit(permits, folio)
            tasks["violations"] = ex.submit(code_violations, folio)

        out = {}
        for key, fut in tasks.items():
            try:
                out[key] = fut.result(timeout=_TIMEOUT + 3)
            except Exception:
                out[key] = {}

    own = out.get("ownership", {})
    # Condo permits/violations are usually filed under the master (parent) folio —
    # if the unit-level query came back empty, retry against the parent.
    parent = own.get("parent_folio")
    if folio and parent and parent != folio:
        if not out.get("permits", {}).get("count"):
            out["permits"] = permits(folio, parent)
        if not out.get("violations", {}).get("open_count"):
            out["violations"] = code_violations(parent)

    sources = [
        "Miami-Dade Property Appraiser (PaGISView)", "Miami-Dade GIS (zoning, land use, municipality)",
        "Miami-Dade Emergency Mgmt (hurricane evac, storm surge)", "Miami-Dade DERM (wetlands, CCCL)",
        "Miami-Dade RER (permits, code violations)", "FEMA NFHL (flood)",
    ]
    return {
        "ownership": own,
        "zoning": out.get("zoning", {}),
        "land_use": out.get("land_use", {}),
        "jurisdiction": out.get("municipality", {}),
        "permits": out.get("permits", {}),
        "code_violations": out.get("violations", {}),
        "environmental": {
            "in_wetland": out.get("wetlands", {}).get("in_wetland"),
            "wetland_basin": out.get("wetlands", {}).get("basin"),
            "near_coastal_control_line": out.get("cccl", {}).get("near_cccl"),
            "ground_elevation_ft": own.get("ground_elev_ft"),
        },
        "hazards": {
            "hurricane_evac_category": out.get("hurricane_evac", {}).get("category"),
            "hurricane_evac_zone": out.get("hurricane_evac", {}).get("zone"),
            "storm_surge_zone": out.get("storm_surge", {}).get("zone"),
            "county_flood_zone": own.get("county_flood_zone"),
        },
        "provenance": {
            "sources": sources,
            "county": "Miami-Dade",
            "fetched_at": datetime.now(timezone.utc).isoformat(),
        },
    }
