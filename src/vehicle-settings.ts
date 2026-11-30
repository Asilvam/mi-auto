import type { MapCoordinates } from './base-map'

export type FuelType = 'gasoline' | 'diesel' | 'hybrid' | 'electric' | 'other'

export type VehicleSettings = {
  name: string
  make: string
  model: string
  year: string
  fuelType: FuelType
  efficiencyKmPerLiter: number
  fuelPriceClp: number
  baseAddress: string
  baseCoordinates: MapCoordinates | null
  platformCommissionPercent: number
}

export function vehicleSettingsPayload(settings: VehicleSettings) {
  return {
    ...settings,
    name: settings.name.trim() || 'Mi auto',
    make: settings.make.trim(),
    model: settings.model.trim(),
    year: settings.year ? Number(settings.year) : null,
    baseAddress: settings.baseAddress.trim(),
    fuelPriceClp: Math.round(settings.fuelPriceClp),
  }
}

export function settingsChanges(before: VehicleSettings, after: VehicleSettings) {
  const labels: Record<keyof VehicleSettings, string> = {
    name: 'Nombre del auto', make: 'Marca', model: 'Modelo', year: 'Año',
    fuelType: 'Combustible', efficiencyKmPerLiter: 'Rendimiento', fuelPriceClp: 'Precio por litro',
    baseAddress: 'Dirección base', baseCoordinates: 'Punto exacto en el mapa',
    platformCommissionPercent: 'Comisión estimada',
  }
  return (Object.keys(labels) as (keyof VehicleSettings)[])
    .filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .map(key => labels[key])
}
