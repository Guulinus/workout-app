import { describe, expect, it } from 'vitest'
import { findLink, forget, isSure, linkKey, remember, tokens } from './foodLinks'

describe('remembered products for photo items', () => {
  it('normalizes names', () => {
    expect(tokens('Naturjoghurt mit Honig')).toEqual(['naturjoghurt', 'honig'])
    expect(linkKey('Müesli, gekocht')).toBe('mueesli')
    expect(linkKey('Honig mit Naturjoghurt')).toBe(linkKey('Naturjoghurt mit Honig'))
  })
  it('finds exact and similar names', () => {
    let links = remember(undefined, 'Naturjoghurt', 'off:7613404000000', 1)
    expect(findLink(links, 'Naturjoghurt')).toMatchObject({ foodId: 'off:7613404000000', exact: true, n: 1 })
    expect(findLink(links, 'Joghurt')).toMatchObject({ exact: false })
    expect(findLink(links, 'Reis')).toBeUndefined()
    links = remember(links, 'Naturjoghurt', 'off:7613404000000', 2)
    expect(isSure(findLink(links, 'Naturjoghurt')!)).toBe(true)
  })
  it('a different product for the same name starts counting again, and can be forgotten', () => {
    let links = remember(undefined, 'Brot', 'a', 1)
    links = remember(links, 'Brot', 'a', 2)
    links = remember(links, 'Brot', 'b', 3)
    expect(findLink(links, 'Brot')).toMatchObject({ foodId: 'b', n: 1 })
    expect(findLink(forget(links, 'Brot'), 'Brot')).toBeUndefined()
  })
})
