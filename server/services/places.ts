import { env } from '../config/env'
import { HttpError } from '../middleware/errorHandler'

export type NearbyPlaceType = 'Hospital' | 'Clinic' | 'Doctor' | 'Pharmacy' | 'Lab' | 'Emergency'

export interface NearbyPlaceResult {
  id: string
  name: string
  type: NearbyPlaceType
  primaryType?: string
  address: string
  lat: number
  lng: number
  distanceMeters?: number
  rating?: number
  userRatingCount?: number
  openNow?: boolean
  openingHoursText?: string
  phone?: string
  websiteUri?: string
  googleMapsUri?: string
}

const TYPE_QUERIES: Record<NearbyPlaceType, string> = {
  Hospital: 'hospital',
  Clinic: 'clinic health center',
  Doctor: 'doctor clinic physician',
  Pharmacy: 'pharmacy medical store',
  Lab: 'diagnostic laboratory pathology lab',
  Emergency: '24 hour emergency hospital trauma center',
}

function getServerKeys(preferred?: string): string[] {
  const list = [
    ...(preferred ? [preferred] : []),
    ...env.GOOGLE_MAPS_SERVER_KEYS,
  ].filter(Boolean)
  const unique = Array.from(new Set(list))
  if (unique.length === 0) {
    throw new HttpError(
      503,
      'Google Maps & Places API key is not configured. Set GOOGLE_MAPS_SERVER_API_KEY in .env.',
      'MAPS_NOT_CONFIGURED',
    )
  }
  return unique
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const R = 6371000
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export async function geocodeLocation(query: string): Promise<{ lat: number; lng: number; formattedAddress: string }> {
  const keys = getServerKeys(env.GOOGLE_PLACES_API_KEY)

  // 1. Try Places API (New) text search first for manual location resolution (works with Places API key)
  for (const key of keys) {
    const resp = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'places.formattedAddress,places.location',
      },
      body: JSON.stringify({
        textQuery: query,
        maxResultCount: 1,
      }),
    })
    if (resp.ok) {
      const data = (await resp.json()) as {
        places?: Array<{ formattedAddress?: string; location?: { latitude: number; longitude: number } }>
      }
      const p = data.places?.[0]
      if (p?.location) {
        return {
          lat: p.location.latitude,
          lng: p.location.longitude,
          formattedAddress: p.formattedAddress || query,
        }
      }
    }
  }

  // 2. Fallback to Google Geocoding API
  let lastMsg = `Could not locate "${query}". Try a city, area, or PIN code.`
  for (const key of keys) {
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json')
    url.searchParams.set('address', query)
    url.searchParams.set('key', key)

    const resp = await fetch(url.toString())
    const data = (await resp.json()) as {
      status: string
      error_message?: string
      results?: Array<{ formatted_address: string; geometry: { location: { lat: number; lng: number } } }>
    }

    if (data.status === 'OK' && data.results?.length) {
      return {
        lat: data.results[0].geometry.location.lat,
        lng: data.results[0].geometry.location.lng,
        formattedAddress: data.results[0].formatted_address,
      }
    }
    if (data.error_message) lastMsg = data.error_message
  }

  throw new HttpError(400, lastMsg)
}

function extractLocalityHint(locationLabel?: string): string | null {
  if (!locationLabel) return null
  const trimmed = locationLabel.trim()
  if (!trimmed || /^current/i.test(trimmed) || /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(trimmed)) return null
  // Prefer city/locality segment before state/country if comma-separated, while keeping enough context
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean)
  if (parts.length >= 2) return `${parts[0]}, ${parts[1]}`
  return parts[0] || null
}

export async function describeCoordinates(lat: number, lng: number): Promise<{ label: string }> {
  const keys = getServerKeys(env.GOOGLE_PLACES_API_KEY)
  for (const key of keys) {
    try {
      const resp = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': key,
          'X-Goog-FieldMask': 'places.formattedAddress,places.shortFormattedAddress',
        },
        body: JSON.stringify({
          maxResultCount: 1,
          locationRestriction: {
            circle: {
              center: { latitude: lat, longitude: lng },
              radius: 2500,
            },
          },
        }),
      })
      if (resp.ok) {
        const data = (await resp.json()) as {
          places?: Array<{ formattedAddress?: string; shortFormattedAddress?: string }>
        }
        const addr = data.places?.[0]?.shortFormattedAddress || data.places?.[0]?.formattedAddress
        if (addr) {
          const segments = addr.split(',').map((s) => s.trim()).filter(Boolean)
          const compact = segments.length > 2 ? segments.slice(-3).join(', ') : addr
          return { label: compact }
        }
      }
    } catch {
      // Fallback handled below
    }
  }
  return { label: `Current location (${lat.toFixed(4)}, ${lng.toFixed(4)})` }
}

export async function searchNearbyHealthcare(params: {
  lat: number
  lng: number
  type: NearbyPlaceType
  radiusMeters?: number
  locationLabel?: string
  keyword?: string
}): Promise<NearbyPlaceResult[]> {
  const keys = getServerKeys(env.GOOGLE_PLACES_API_KEY)
  const radius = Math.min(25000, Math.max(1000, params.radiusMeters || 6000))
  const localityHint = extractLocalityHint(params.locationLabel)
  const baseQuery = params.keyword?.trim()
    ? params.type === 'Doctor' && /doctor|specialist|physician|clinic/i.test(params.keyword)
      ? params.keyword.trim()
      : `${params.keyword.trim()} ${TYPE_QUERIES[params.type]}`
    : TYPE_QUERIES[params.type]
  const textQuery = localityHint ? `${baseQuery} in ${localityHint}` : baseQuery

  let lastError = 'Google Places API request failed.'

  for (const key of keys) {
    const resp = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.primaryTypeDisplayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.nationalPhoneNumber,places.internationalPhoneNumber,places.regularOpeningHours,places.websiteUri,places.googleMapsUri',
      },
      body: JSON.stringify({
        textQuery,
        locationBias: {
          circle: {
            center: { latitude: params.lat, longitude: params.lng },
            radius,
          },
        },
        maxResultCount: 20,
      }),
    })

    if (!resp.ok) {
      const errBody = (await resp.json().catch(() => null)) as { error?: { message?: string } } | null
      lastError = errBody?.error?.message || `Google Places API error (${resp.status})`
      if (resp.status === 403 || resp.status === 401) continue
      throw new HttpError(502, lastError)
    }

    const data = (await resp.json()) as {
      places?: Array<{
        id: string
        displayName?: { text: string }
        primaryTypeDisplayName?: { text: string }
        formattedAddress?: string
        location?: { latitude: number; longitude: number }
        rating?: number
        userRatingCount?: number
        nationalPhoneNumber?: string
        internationalPhoneNumber?: string
        regularOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] }
        websiteUri?: string
        googleMapsUri?: string
      }>
    }

    const maxLocalDistance = Math.max(radius * 2.5, 35000)
    const mapped = (data.places || [])
      .filter((p) => p.location)
      .map((p) => {
        const plat = p.location!.latitude
        const plng = p.location!.longitude
        return {
          id: p.id,
          name: p.displayName?.text || 'Healthcare facility',
          type: params.type,
          primaryType: p.primaryTypeDisplayName?.text,
          address: p.formattedAddress || '',
          lat: plat,
          lng: plng,
          distanceMeters: haversineMeters(params.lat, params.lng, plat, plng),
          rating: p.rating,
          userRatingCount: p.userRatingCount,
          openNow: p.regularOpeningHours?.openNow,
          openingHoursText: p.regularOpeningHours?.weekdayDescriptions?.[0],
          phone: p.nationalPhoneNumber || p.internationalPhoneNumber,
          websiteUri: p.websiteUri,
          googleMapsUri: p.googleMapsUri,
        }
      })
      .sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0))

    // Prioritize strictly local results (e.g., Indore stays in Indore rather than distant cities)
    const strictlyLocal = mapped.filter((p) => (p.distanceMeters ?? 0) <= maxLocalDistance)
    return strictlyLocal.length > 0 ? strictlyLocal : mapped.slice(0, 8)
  }

  throw new HttpError(502, lastError)
}

export async function computeRoute(params: {
  originLat: number
  originLng: number
  destLat: number
  destLng: number
  travelMode?: 'DRIVE' | 'WALK' | 'TWO_WHEELER'
}): Promise<{ distanceMeters: number; durationText: string; encodedPolyline?: string }> {
  const keys = getServerKeys(env.GOOGLE_ROUTES_API_KEY)
  let lastError = 'Google Routes API request failed.'

  for (const key of keys) {
    const resp = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline',
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: params.originLat, longitude: params.originLng } } },
        destination: { location: { latLng: { latitude: params.destLat, longitude: params.destLng } } },
        travelMode: params.travelMode || 'DRIVE',
      }),
    })

    if (!resp.ok) {
      const errBody = (await resp.json().catch(() => null)) as { error?: { message?: string } } | null
      lastError = errBody?.error?.message || `Google Routes API error (${resp.status})`
      if (resp.status === 403 || resp.status === 401) continue
      throw new HttpError(502, lastError)
    }

    const data = (await resp.json()) as {
      routes?: Array<{
        distanceMeters?: number
        duration?: string
        polyline?: { encodedPolyline?: string }
      }>
    }

    const route = data.routes?.[0]
    if (!route) {
      throw new HttpError(404, 'No route found between the selected points.')
    }

    const secs = Number((route.duration || '0s').replace('s', '')) || 0
    const mins = Math.max(1, Math.round(secs / 60))

    return {
      distanceMeters: route.distanceMeters || 0,
      durationText: mins >= 60 ? `${Math.floor(mins / 60)} hr ${mins % 60} min` : `${mins} min`,
      encodedPolyline: route.polyline?.encodedPolyline,
    }
  }

  throw new HttpError(502, lastError)
}
