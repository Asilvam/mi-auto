type TripAddresses = { start: string; end: string; stops: string[] }

export function collectRecentAddresses(trips: TripAddresses[], baseAddress: string, limit = 12) {
  const candidates = [...trips.flatMap((trip) => [trip.end, ...trip.stops, trip.start]), baseAddress]
  const seen = new Set<string>()
  const result: string[] = []
  for (const address of candidates) {
    const value = address.trim().replace(/\s+/g, ' ')
    const key = value.toLocaleLowerCase('es-CL')
    if (!value || seen.has(key)) continue
    seen.add(key)
    result.push(value)
    if (result.length >= limit) break
  }
  return result
}
