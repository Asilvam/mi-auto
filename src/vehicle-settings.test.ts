import { describe, expect, it } from 'vitest'
import { settingsChanges, vehicleSettingsPayload, type VehicleSettings } from './vehicle-settings'

const saved: VehicleSettings = {
  name: 'Mi auto', make: 'Toyota', model: 'Yaris', year: '2020', fuelType: 'diesel',
  efficiencyKmPerLiter: 10, fuelPriceClp: 1450,
  baseAddress: 'Luis Cousiño 1625, Quintero', baseCoordinates: [-71.53, -32.78],
  platformCommissionPercent: 25,
}

describe('settings persistence', () => {
  it('keeps base and commission intact when only vehicle data changes', () => {
    expect(vehicleSettingsPayload({ ...saved, name: ' Mi Yaris ', efficiencyKmPerLiter: 12.5 })).toMatchObject({
      name: 'Mi Yaris', year: 2020, efficiencyKmPerLiter: 12.5,
      baseAddress: saved.baseAddress, baseCoordinates: saved.baseCoordinates, platformCommissionPercent: 25,
    })
    expect(saved.name).toBe('Mi auto')
  })

  it('explicitly clears optional values instead of retaining a previous year or map point', () => {
    const payload = vehicleSettingsPayload({ ...saved, year: '', baseCoordinates: null })
    expect(payload.year).toBeNull()
    expect(payload.baseCoordinates).toBeNull()
    expect(payload.baseAddress).toBe(saved.baseAddress)
  })

  it('detects a moved map point even when the street address stays the same', () => {
    expect(settingsChanges(saved, { ...saved, baseCoordinates: [-71.531, -32.781] })).toEqual(['Punto exacto en el mapa'])
  })

  it('lists only pending changes and treats equivalent coordinates as unchanged', () => {
    expect(settingsChanges(saved, { ...saved, baseCoordinates: [-71.53, -32.78] })).toEqual([])
    expect(settingsChanges(saved, { ...saved, fuelPriceClp: 1500, platformCommissionPercent: 0 })).toEqual(['Precio por litro', 'Comisión estimada'])
  })
})
