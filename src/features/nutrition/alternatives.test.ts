import { describe, expect, it } from 'vitest'
import { distanceKm, pickPrice } from './alternatives'

describe('prices', () => {
  const list = [
    { price: 4.05, currency: 'EUR', date: '2026-11-05', location: { osm_name: 'Carrefour', osm_lat: 48.69, osm_lon: 6.18 } },
    { price: 5.2, currency: 'CHF', date: '2026-10-01', location: { osm_name: 'Coop Bern', osm_lat: 46.948, osm_lon: 7.44 } },
    { price: 4.9, currency: 'CHF', date: '2026-09-01', location: { osm_name: 'Migros Zürich', osm_lat: 47.37, osm_lon: 8.54 } },
  ]
  it('prefers CHF and the most recent price', () => {
    expect(pickPrice(list)).toMatchObject({ price: 5.2, store: 'Coop Bern' })
  })
  it('prefers the nearest store when the location is known', () => {
    expect(pickPrice(list, { lat: 47.38, lon: 8.53 })).toMatchObject({ store: 'Migros Zürich' })
    expect(Math.round(distanceKm({ lat: 46.948, lon: 7.44 }, { lat: 47.37, lon: 8.54 }))).toBe(95)
  })
  it('handles empty lists', () => {
    expect(pickPrice([])).toBeUndefined()
  })
})
