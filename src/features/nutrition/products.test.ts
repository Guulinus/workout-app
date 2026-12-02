import { describe, expect, it } from 'vitest'
import { parseLabel } from './cloudAi'
import { checkIngredients, parseNonFood } from './products'

const dove = parseNonFood(
  {
    product_name: 'DOVE Déodorant Anti-Transpirant Stick',
    brands: 'Dove',
    ingredients_text: 'Aqua, Aluminum Chlorohydrate, Glyceryl Stearate, PEG-20 Stearate, Parfum, Paraffinum Liquidum, Limonene, Linalool',
    ingredients_tags: ['en:aqua', 'en:aluminum-chlorohydrate', 'en:peg-20-stearate', 'en:paraffinum-liquidum', 'en:limonene'],
    labels_tags: ['en:green-dot'],
  },
  '80466468',
  'beauty',
)!

describe('ingredient check', () => {
  it('flags aluminium, mineral oil, PEG and fragrance allergens', () => {
    const c = checkIngredients(dove)
    expect(c.flags.map((f) => f.name)).toEqual(['Aluminiumsalze', 'Mineralöl', 'PEG/PPG-Verbindungen', 'Deklarierte Duftstoff-Allergene'])
    expect(c.score).toBe(100 - 12 - 4 - 4 - 4)
    expect(c.label).toBe('Gut')
  })
  it('rates banned substances as bad', () => {
    const p = parseNonFood({ product_name: 'X', ingredients_text: 'Aqua, Triclosan, Isobutylparaben, DMDM Hydantoin, Methylparaben' }, '1', 'beauty')!
    const c = checkIngredients(p)
    expect(c.flags[0].level).toBe('hoch')
    expect(c.label).toBe('Schlecht')
  })
  it('rewards good labels and handles missing ingredients', () => {
    const p = parseNonFood({ product_name: 'Natur-Deo', ingredients_text: 'Alcohol, Aqua, Glycerin', labels_tags: ['en:vegan', 'en:organic'] }, '2', 'beauty')!
    expect(checkIngredients(p)).toMatchObject({ score: 100, good: ['Vegan', 'Bio'] })
    expect(checkIngredients(parseNonFood({ product_name: 'Y' }, '3', 'product')!).unknown).toBe(true)
  })
})

describe('nutrition label from the AI', () => {
  it('parses values and rejects empty answers', () => {
    expect(parseLabel('Hier: {"name":"Birchermüesli","kcal":"352","protein":"9,5","carbs":60,"fat":7}')).toMatchObject({ name: 'Birchermüesli', kcal: 352, protein: 9.5 })
    expect(parseLabel('{"kcal":0}')).toBeNull()
  })
})
