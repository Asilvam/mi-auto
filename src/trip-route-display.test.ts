import { describe, expect, it } from 'vitest'
import { recentTripDate, tripRouteDisplay } from './trip-route-display'

describe('recentTripDate', () => {
  it('shows a compact date in Chile time, including the previous calendar day at UTC midnight', () => {
    const formatted = recentTripDate('2026-11-30T02:20:00.000Z')
    expect(formatted).toContain('29')
    expect(formatted).toContain('nov')
    expect(formatted).toContain('23:20')
    expect(formatted).not.toContain('2026')
  })

  it('keeps the list usable with an invalid stored date', () => {
    expect(recentTripDate('invalid')).toBe('Fecha no disponible')
  })
})

describe('tripRouteDisplay', () => {
  it('shows shared trip origin and destination once instead of repeating the full route', () => {
    expect(tripRouteDisplay({ mode: 'Viaje compartido', start: 'Quintero', end: 'Viña del Mar', stops: [] })).toEqual({
      title: 'Quintero',
      subtitle: '→ Viña del Mar',
    })
  })

  it('keeps only street and commune in long addresses', () => {
    expect(tripRouteDisplay({
      mode: 'Viaje compartido',
      start: 'Luis Cousiño 1625, Quintero, Valparaíso 2490000, Chile',
      end: '23 Norte 950, Viña del Mar, Valparaíso 2520000, Chile',
      stops: [],
    })).toEqual({
      title: 'Luis Cousiño 1625, Quintero',
      subtitle: '→ 23 Norte 950, Viña del Mar',
    })
  })

  it('shows the number and ordered addresses of delivery stops', () => {
    expect(tripRouteDisplay({ mode: 'Delivery', start: 'Base Quintero', end: 'Base Quintero', stops: ['Dirección 1', 'Dirección 2'] })).toEqual({
      title: 'Delivery · 2 paradas',
      subtitle: 'Base Quintero → Dirección 1 → Dirección 2',
    })
  })

  it('shortens the base and every delivery stop', () => {
    expect(tripRouteDisplay({
      mode: 'Delivery',
      start: 'Luis Cousiño 1625, Quintero, Valparaíso 2490000, Chile',
      end: 'Luis Cousiño 1625, Quintero, Valparaíso 2490000, Chile',
      stops: ['Balmaceda 522, Quintero, Valparaíso 2490000, Chile'],
    })).toEqual({
      title: 'Delivery · 1 parada',
      subtitle: 'Luis Cousiño 1625, Quintero → Balmaceda 522, Quintero',
    })
  })
})
