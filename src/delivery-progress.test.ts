import { describe, expect, it } from 'vitest'
import { toggleCompletedStop } from './delivery-progress'

describe('toggleCompletedStop', () => {
  it('marks a stop as completed', () => {
    expect(toggleCompletedStop(['Parada A'], 'Parada B')).toEqual(['Parada A', 'Parada B'])
  })

  it('returns a completed stop to pending', () => {
    expect(toggleCompletedStop(['Parada A', 'Parada B'], 'Parada A')).toEqual(['Parada B'])
  })
})
