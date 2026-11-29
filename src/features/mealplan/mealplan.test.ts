import { describe, expect, it } from 'vitest'
import { INGREDIENTS } from '@/data/recipes'

import { PRICES, estimatePrice } from '@/data/prices'
describe('shopping prices', () => {
  it('has a reference price for every ingredient', () => {
    expect(Object.keys(INGREDIENTS).filter((k) => !PRICES[k])).toEqual([])
  })
  it('buys whole packs', () => {
    expect(estimatePrice('oats', 300)).toMatchObject({ packs: 1, chf: 1.6 })
    expect(estimatePrice('chicken', 1200)).toMatchObject({ packs: 3, chf: 40.5 })
    expect(estimatePrice('manual:kaffee', 100)).toBeUndefined()
  })
})
