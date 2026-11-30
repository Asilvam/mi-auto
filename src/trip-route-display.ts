export type TripRouteDisplayInput = {
  mode: 'Viaje compartido' | 'Delivery'
  start: string
  end: string
  stops: string[]
}

export function shortPlaceAddress(address: string) {
  return address.split(',').map((part) => part.trim()).filter(Boolean).slice(0, 2).join(', ')
}

export function recentTripDate(dateISO: string) {
  const date = new Date(dateISO)
  if (!Number.isFinite(date.getTime())) return 'Fecha no disponible'
  return new Intl.DateTimeFormat('es-CL', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23', timeZone: 'America/Santiago',
  }).format(date)
}

export function tripRouteDisplay({ mode, start, end, stops }: TripRouteDisplayInput) {
  if (mode === 'Delivery') {
    const stopCount = stops.length
    const label = `${stopCount} parada${stopCount === 1 ? '' : 's'}`
    return {
      title: `Delivery · ${label}`,
      subtitle: stops.length
        ? [start, ...stops].map(shortPlaceAddress).join(' → ')
        : `${shortPlaceAddress(start)} → ${shortPlaceAddress(end)}`,
    }
  }

  return { title: shortPlaceAddress(start), subtitle: `→ ${shortPlaceAddress(end)}` }
}
