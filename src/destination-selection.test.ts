import { describe, expect, it } from 'vitest'
import { isValidDestinationSelection } from './destination-selection'

describe('isValidDestinationSelection', () => {
  it('accepts a selected place with an address and valid coordinates', () => {
    expect(isValidDestinationSelection({ fullAddress: 'Avenida Libertad 100, Viña del Mar', coordinates: [-71.55, -33.02] })).toBe(true)
  })

  it('rejects missing addresses or invalid coordinates before recalculating', () => {
    expect(isValidDestinationSelection(null)).toBe(false)
    expect(isValidDestinationSelection({ fullAddress: '  ', coordinates: [-71.55, -33.02] })).toBe(false)
    expect(isValidDestinationSelection({ fullAddress: 'Destino', coordinates: [NaN, -33.02] })).toBe(false)
    expect(isValidDestinationSelection({ fullAddress: 'Destino', coordinates: [-181, -33.02] })).toBe(false)
  })
})
