export type DeliveryRateRange = { startTime: string }

export function deliveryFeeClp(rate: { amountClp: number } | null | undefined) {
  return rate?.amountClp ?? 0
}

export function deliveryResultClp(feeClp: number, vehicleCostClp: number) {
  return Math.max(0, feeClp - vehicleCostClp)
}

export function sortDeliveryRates<T extends DeliveryRateRange>(rates: T[]) {
  return [...rates].sort((a, b) => a.startTime.localeCompare(b.startTime))
}
