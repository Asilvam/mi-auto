import { describe, expect, it } from 'vitest'
import { completedStopsForDisplay, currentDeliveryLeg, markNextStopCompleted, nextStopToComplete, toggleCompletedStop } from './delivery-progress'

describe('current delivery map leg', () => {
  it('starts at the base and includes only the first pending destination', () => {
    expect(currentDeliveryLeg('Base', ['A', 'B', 'C'], [])).toEqual({ origin: 'Base', destination: 'A', returning: false })
  })

  it('continues from the last completed stop toward the next pending stop', () => {
    expect(currentDeliveryLeg('Base', ['A', 'B', 'C'], ['A'])).toEqual({ origin: 'A', destination: 'B', returning: false })
    expect(currentDeliveryLeg('Base', ['A', 'B', 'C'], ['A', 'B'])).toEqual({ origin: 'B', destination: 'C', returning: false })
  })

  it('shows the return to base only after all deliveries are done', () => {
    expect(currentDeliveryLeg('Base', ['A', 'B'], ['A', 'B'])).toEqual({ origin: 'B', destination: 'Base', returning: true })
  })
})

describe('toggleCompletedStop', () => {
  it('marks a stop as completed', () => {
    expect(toggleCompletedStop(['Parada A'], 'Parada B')).toEqual(['Parada A', 'Parada B'])
  })

  it('returns a completed stop to pending', () => {
    expect(toggleCompletedStop(['Parada A', 'Parada B'], 'Parada A')).toEqual(['Parada B'])
  })
})

describe('completedStopsForDisplay', () => {
  it('shows all stops as done for a finalized delivery', () => {
    expect(completedStopsForDisplay('completed', ['A', 'B'], [])).toEqual(['A', 'B'])
  })

  it('preserves individual progress while a delivery is active', () => {
    expect(completedStopsForDisplay('in_progress', ['A', 'B'], ['A'])).toEqual(['A'])
  })
})

describe('sequential delivery progress', () => {
  it('returns the next pending stop in the planned order', () => {
    expect(nextStopToComplete(['A', 'B', 'C'], [])).toBe('A')
    expect(nextStopToComplete(['A', 'B', 'C'], ['A', 'B'])).toBe('C')
    expect(nextStopToComplete(['A', 'B'], ['A', 'B'])).toBeNull()
  })

  it('marks only the next stop and ignores an attempt to skip ahead', () => {
    expect(markNextStopCompleted(['A', 'B', 'C'], [], 'B')).toEqual([])
    expect(markNextStopCompleted(['A', 'B', 'C'], ['A'], 'B')).toEqual(['A', 'B'])
  })
})
