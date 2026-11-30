export function toggleCompletedStop(completedStops: string[], stop: string) {
  return completedStops.includes(stop)
    ? completedStops.filter((item) => item !== stop)
    : [...completedStops, stop]
}

export function completedStopsForDisplay(status: string, stops: string[], completedStops: string[]) {
  return status === 'completed' ? stops : completedStops
}

export function nextStopToComplete(stops: string[], completedStops: string[]) {
  return stops.find((stop) => !completedStops.includes(stop)) ?? null
}

export function currentDeliveryLeg(base: string, stops: string[], completedStops: string[]) {
  const nextIndex = stops.findIndex(stop => !completedStops.includes(stop))
  return {
    origin: nextIndex === 0 ? base : stops[nextIndex === -1 ? stops.length - 1 : nextIndex - 1] ?? base,
    destination: nextIndex === -1 ? base : stops[nextIndex],
    returning: nextIndex === -1,
  }
}

export function markNextStopCompleted(stops: string[], completedStops: string[], stop: string) {
  if (nextStopToComplete(stops, completedStops) !== stop) return completedStops
  return [...completedStops, stop]
}
