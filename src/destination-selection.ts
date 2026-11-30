import type { MapCoordinates } from './base-map'

export type DestinationSelection = {
  fullAddress: string
  coordinates: MapCoordinates
}

export function isValidDestinationSelection(place: DestinationSelection | null | undefined) {
  if (!place?.fullAddress.trim()) return false
  const [longitude, latitude] = place.coordinates
  return Number.isFinite(longitude)
    && Number.isFinite(latitude)
    && longitude >= -180 && longitude <= 180
    && latitude >= -90 && latitude <= 90
}
