import { describe, expect, it } from 'vitest'
import { routeChoicePreview, routeForChoice } from './route-choice'

const economical = { id: 'economical', distanceMeters: 82000, durationSeconds: 7200, totalCostClp: 10500 }
const fastest = { id: 'fastest', distanceMeters: 91000, durationSeconds: 5700, totalCostClp: 13200 }
const plan = { preferences: { economical, fastest } }

describe('route choices', () => {
  it('switches the selected route between the requested alternatives', () => {
    expect(routeForChoice(plan, 'Económica')).toBe(economical)
    expect(routeForChoice(plan, 'Más rápida')).toBe(fastest)
  })

  it('shows each alternative own estimate instead of repeating the selected route', () => {
    expect(routeChoicePreview(plan)).toEqual({ economical, fastest })
  })

  it('returns no route until Mapbox provides an alternative', () => {
    expect(routeForChoice(null, 'Económica')).toBeNull()
    expect(routeForChoice({ preferences: { economical, fastest: null } }, 'Más rápida')).toBeNull()
  })
})
