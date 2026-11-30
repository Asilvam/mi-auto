import { describe, expect, it } from 'vitest'
import { deliveryFeeClp, deliveryResultClp, sortDeliveryRates } from './delivery-rates'

describe('deliveryResultClp', () => {
  it.each([
    [0, 995, 0],
    [500, 995, 0],
    [995, 995, 0],
    [1500, 995, 505],
  ])('shows a nonnegative result for a fee of %s and cost of %s', (fee, cost, expected) => {
    expect(deliveryResultClp(fee, cost)).toBe(expected)
  })
})

describe('deliveryFeeClp', () => {
  it('defaults to free outside configured hours', () => {
    expect(deliveryFeeClp(null)).toBe(0)
    expect(deliveryFeeClp(undefined)).toBe(0)
  })

  it('preserves explicitly free time bands', () => {
    expect(deliveryFeeClp({ amountClp: 0 })).toBe(0)
  })

  it('charges the configured price when a time band applies', () => {
    expect(deliveryFeeClp({ amountClp: 500 })).toBe(500)
    expect(deliveryFeeClp({ amountClp: 1000 })).toBe(1000)
  })
})

describe('sortDeliveryRates', () => {
  it('orders time bands from earliest to latest without mutating them', () => {
    const rates = [{ id: 'late', startTime: '18:00' }, { id: 'early', startTime: '00:00' }, { id: 'day', startTime: '08:00' }]
    expect(sortDeliveryRates(rates).map(rate => rate.id)).toEqual(['early', 'day', 'late'])
    expect(rates[0].id).toBe('late')
  })
})
