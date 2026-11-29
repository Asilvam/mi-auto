export function toggleCompletedStop(completedStops: string[], stop: string) {
  return completedStops.includes(stop)
    ? completedStops.filter((item) => item !== stop)
    : [...completedStops, stop]
}
