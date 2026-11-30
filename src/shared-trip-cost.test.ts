import { describe, expect, it } from 'vitest'
import { sharedTripParticipantLabel, sharedTripRowSummary, splitSharedTripCost } from './shared-trip-cost'

describe('splitSharedTripCost', () => {
  it('shows the total and rounds the per-person share up to a whole peso', () => {
    expect(splitSharedTripCost(1000, 3)).toEqual({
      totalCostClp: 1000,
      participantCount: 3,
      costPerParticipantClp: 334,
    })
  })

  it('uses one person when the participant count is invalid', () => {
    expect(splitSharedTripCost(1500, 0)).toMatchObject({ participantCount: 1, costPerParticipantClp: 1500 })
    expect(splitSharedTripCost(1500, Number.NaN)).toMatchObject({ participantCount: 1, costPerParticipantClp: 1500 })
  })
})

describe('sharedTripParticipantLabel', () => {
  it('clarifies that the driver is included in the split', () => {
    expect(sharedTripParticipantLabel(3)).toBe('3 personas (incluye conductor)')
    expect(sharedTripParticipantLabel(1)).toBe('1 persona (solo conductor)')
  })
})

describe('sharedTripRowSummary', () => {
  it('shows a concise per-person contribution for the history row', () => {
    expect(sharedTripRowSummary(3, 3586)).toBe('3 pers. · $3.586 c/u')
  })
})
