import { describe, expect, it } from 'vitest'
import { distanceKmToMeters, estimateRecordedTripCost } from './recorded-trip'

describe('recorded trip values', () => {
  it('converts odometer kilometers into meters', () => {
    expect(distanceKmToMeters(12.4)).toBe(12400)
  })

  it('estimates fuel again from recorded distance and actual tolls', () => {
    expect(estimateRecordedTripCost(12, 12, 1300, 500)).toEqual({
      fuelCostClp: 1300,
      tollsClp: 500,
      totalCostClp: 1800,
    })
  })
})
