import { describe, expect, it } from 'vitest'
import { collectRecentAddresses } from './recent-addresses'

describe('collectRecentAddresses', () => {
  it('collects distinct saved route addresses with most recent routes first', () => {
    expect(collectRecentAddresses([
      { start: 'Base, Quintero', end: 'Plaza A, Quintero', stops: ['Calle 1, Quintero'] },
      { start: 'Base, Quintero', end: 'Plaza A, Quintero', stops: ['Calle 2, Quintero'] },
    ], 'Base, Quintero')).toEqual([
      'Plaza A, Quintero', 'Calle 1, Quintero', 'Base, Quintero', 'Calle 2, Quintero',
    ])
  })

  it('trims addresses and applies the suggestion limit', () => {
    expect(collectRecentAddresses([
      { start: ' A ', end: 'B', stops: ['C'] },
    ], 'D', 2)).toEqual(['B', 'C'])
  })
})
