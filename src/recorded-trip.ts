export function distanceKmToMeters(distanceKm: number) {
  return Math.round(distanceKm * 1000)
}

export function estimateRecordedTripCost(distanceKm: number, kmPerLiter: number, fuelPriceClp: number, tollsClp: number) {
  const fuelCostClp = Math.round((distanceKm / kmPerLiter) * fuelPriceClp)
  const safeTollsClp = Math.max(0, Math.round(tollsClp))
  return { fuelCostClp, tollsClp: safeTollsClp, totalCostClp: fuelCostClp + safeTollsClp }
}
