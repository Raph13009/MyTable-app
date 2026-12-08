/** Region dim-mask, radius polygon, and Mapbox style helpers for ExploreMap. */

import type mapboxgl from 'mapbox-gl'
import {
  DEFAULT_REGION_BORDER_COLOR,
  EUROPE_MAX_BOUNDS,
  FOCUS_REGION_BORDER_COLOR,
  RADIUS_BUBBLE_STORAGE_KEY,
} from './exploreMapIds'

export function getRadiusBubbleDismissed(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return localStorage.getItem(RADIUS_BUBBLE_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function setRadiusBubbleDismissed(dismissed: boolean): void {
  if (typeof window === 'undefined') return
  try {
    if (dismissed) localStorage.setItem(RADIUS_BUBBLE_STORAGE_KEY, '1')
    else localStorage.removeItem(RADIUS_BUBBLE_STORAGE_KEY)
  } catch {}
}

export function getRegionsFillColorExpression(_regionCode: string | null): unknown { return '#FFFFFF' }
export function getRegionsFillOpacityExpression(_regionCode: string | null): unknown { return 0 }
export function getRegionsBorderColorExpression(regionCode: string | null): unknown {
  if (!regionCode) return DEFAULT_REGION_BORDER_COLOR
  return ['case', ['==', ['get', 'code'], regionCode], FOCUS_REGION_BORDER_COLOR, DEFAULT_REGION_BORDER_COLOR]
}
export function getRegionsBorderWidthExpression(regionCode: string | null): unknown {
  if (!regionCode) return 1.15
  return ['case', ['==', ['get', 'code'], regionCode], 1.35, 0.95]
}
export function getRegionsBorderOpacityExpression(regionCode: string | null): unknown {
  if (!regionCode) return 0.7
  return ['case', ['==', ['get', 'code'], regionCode], 0.85, 0.45]
}

export function hideMapNoiseLayers(map: mapboxgl.Map) {
  if (!map.isStyleLoaded()) return
  const layers = map.getStyle()?.layers || []
  const hiddenKeywords = ['road-label','motorway','country-label','state-label','settlement-label','settlement-subdivision-label','airport-label','transit-label','poi-label','marine','waterway-label','water-label','natural-line-label','natural-point-label','water-line-label','water-point-label']
  layers.forEach((layer) => {
    const id = layer.id.toLowerCase()
    if (hiddenKeywords.some((k) => id.includes(k))) {
      try { map.setLayoutProperty(layer.id, 'visibility', 'none') } catch {}
    }
  })
}

function extractOuterRings(geometry: GeoJSON.Geometry | null | undefined): Array<Array<[number, number]>> {
  if (!geometry) return []
  if (geometry.type === 'Polygon') {
    const outer = geometry.coordinates?.[0]
    return outer ? [outer as Array<[number, number]>] : []
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.map((p) => p?.[0] as Array<[number, number]> | undefined).filter((r): r is Array<[number, number]> => Array.isArray(r) && r.length > 2)
  }
  return []
}

export function buildDimMaskGeoJSON(
  regionsGeojson: GeoJSON.FeatureCollection<GeoJSON.Geometry, { code?: string }> | null,
  focusedRegionCode: string | null
): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  const [minLng, minLat] = EUROPE_MAX_BOUNDS[0]
  const [maxLng, maxLat] = EUROPE_MAX_BOUNDS[1]
  const outerRing: Array<[number, number]> = [[minLng, minLat],[maxLng, minLat],[maxLng, maxLat],[minLng, maxLat],[minLng, minLat]]
  if (!focusedRegionCode || !regionsGeojson) {
    return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [outerRing] } }] }
  }
  const focusedFeature = regionsGeojson.features.find((f) => String(f.properties?.code || '') === focusedRegionCode)
  const holeRings = extractOuterRings(focusedFeature?.geometry)
  return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [outerRing, ...holeRings] } }] }
}

export function buildRadiusPolygon(longitude: number, latitude: number, radiusKm: number, points = 64): GeoJSON.Feature<GeoJSON.Polygon> {
  const earthRadiusKm = 6371
  const latRad = (latitude * Math.PI) / 180
  const lngRad = (longitude * Math.PI) / 180
  const angularDistance = radiusKm / earthRadiusKm
  const coordinates: Array<[number, number]> = []
  for (let i = 0; i <= points; i += 1) {
    const bearing = (2 * Math.PI * i) / points
    const lat2 = Math.asin(Math.sin(latRad) * Math.cos(angularDistance) + Math.cos(latRad) * Math.sin(angularDistance) * Math.cos(bearing))
    const lng2 = lngRad + Math.atan2(Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(latRad), Math.cos(angularDistance) - Math.sin(latRad) * Math.sin(lat2))
    coordinates.push([(lng2 * 180) / Math.PI, (lat2 * 180) / Math.PI])
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [coordinates] } }
}
