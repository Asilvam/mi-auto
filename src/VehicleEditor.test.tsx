import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import VehicleEditor from './VehicleEditor'
import type { VehicleSettings } from './vehicle-settings'

const value: VehicleSettings = {
  name: 'Mi vehículo', make: '', model: '', year: '', fuelType: 'diesel',
  efficiencyKmPerLiter: 12.5, fuelPriceClp: 1450, baseAddress: 'BASE PRIVADA',
  baseCoordinates: [-71.53, -32.78], platformCommissionPercent: 25,
}

describe('vehicle editor', () => {
  it('offers only vehicle and fuel settings, with an automatically calculated equivalent', () => {
    const html = renderToStaticMarkup(<VehicleEditor value={value} configured saving={false} onSave={vi.fn()} onCancel={vi.fn()}/>)
    expect(html).toContain('Datos del auto')
    expect(html).toContain('Consumo')
    expect(html).toContain('<output>8,0')
    expect(html).toContain('L/100 km')
    expect(html).toContain('Guardar cambios')
    expect(html).not.toContain('BASE PRIVADA')
    expect(html).not.toContain('Comisión')
    expect(html).not.toContain('Dirección base')
  })
})
