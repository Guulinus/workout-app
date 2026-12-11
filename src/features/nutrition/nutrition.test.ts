import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DISH_CLASSES } from '@/data/dishes'
import { BASIC_FOODS } from '@/data/foods'
import type { Food } from '@/lib/types'
import { healthReport } from './health'
import { parseProduct } from './off'
import { forAmount, kcalFromMacros, sumEntries } from './nutrients'

describe('food model classes', () => {
  it('dish table matches the model output order exactly', () => {
    const classes = readFileSync('public/models/food101_classes.txt', 'utf8').trim().split(/\r?\n/)
    expect(classes).toHaveLength(101)
    expect(DISH_CLASSES.map(([c]) => c)).toEqual(classes)
  })
  it('nutrient tables are plausible (kcal ≈ macros)', () => {
    for (const [, [name, kcal, p, c, f]] of DISH_CLASSES) {
      const est = kcalFromMacros(p, c, f)
      expect(Math.abs(est - kcal), name).toBeLessThan(Math.max(40, kcal * 0.15))
    }
    for (const f of BASIC_FOODS) {
      if (/bier|wein/i.test(f.name)) continue // alcohol has its own kcal
      const est = kcalFromMacros(f.per100.protein, f.per100.carbs, f.per100.fat)
      expect(Math.abs(est - f.per100.kcal), f.name).toBeLessThan(Math.max(40, f.per100.kcal * 0.15))
    }
  })
})

describe('amounts', () => {
  it('scales per 100 g values', () => {
    expect(forAmount({ kcal: 372, protein: 13.5, carbs: 59, fat: 7 }, 50)).toMatchObject({ kcal: 186, protein: 6.8, carbs: 29.5, fat: 3.5 })
  })
  it('sums a day', () => {
    expect(sumEntries([{ kcal: 100, protein: 1.25, carbs: 2, fat: 3 }, { kcal: 50, protein: 1.25, carbs: 0, fat: 0 }])).toEqual({ kcal: 150, protein: 2.5, carbs: 2, fat: 3 })
  })
})

describe('Open Food Facts parsing', () => {
  it('reads nutriments, grades and German texts', () => {
    const f = parseProduct({
      code: '7610000000000',
      product_name: 'Choco',
      product_name_de: 'Schoggi',
      brands: 'Swiss Brand, Other',
      nutriscore_grade: 'e',
      nova_group: 4,
      additives_tags: ['en:e322', 'en:e471', 'en:e150d'],
      allergens_tags: ['en:milk', 'en:nuts'],
      quantity: '100 g',
      serving_quantity: '25',
      nutriments: { 'energy-kcal_100g': 540, proteins_100g: 6, carbohydrates_100g: 58, fat_100g: 31, sugars_100g: 55, 'saturated-fat_100g': 19, salt_100g: 0.2 },
      nutrient_levels: { sugars: 'high', 'saturated-fat': 'high', fat: 'high', salt: 'low' },
    })!
    expect(f.name).toBe('Schoggi')
    expect(f.brand).toBe('Swiss Brand')
    expect(f.servingG).toBe(25)
    expect(f.allergens).toEqual(['Milch', 'Nüsse'])
    const h = healthReport(f)
    expect(h.score).toBeLessThan(25)
    expect(h.label).toBe('Schlecht')
    expect(h.controversial.map((c) => c.code)).toEqual(['E150D'])
    expect(h.bad).toContain('Viel Zucker')
  })
  it('falls back to kJ and skips products without energy', () => {
    expect(parseProduct({ nutriments: { energy_100g: 418.4 } })!.per100.kcal).toBe(100)
    expect(parseProduct({ nutriments: {} })).toBeNull()
  })
})

describe('health score', () => {
  const base: Food = { id: 'x', name: 'x', source: 'basic', per100: { kcal: 60, protein: 3, carbs: 8, fat: 0.5, sugar: 2, fiber: 7 } }
  it('rewards unprocessed, fibre-rich food', () => {
    const h = healthReport({ ...base, nova: 1, nutriScore: 'a' })
    expect(h.score).toBeGreaterThanOrEqual(90)
    expect(h.label).toBe('Ausgezeichnet')
    expect(h.good).toContain('Ballaststoffreich')
  })
  it('estimates without Nutri-Score', () => {
    expect(healthReport(base).score).toBeGreaterThan(70)
    expect(healthReport({ ...base, per100: { kcal: 500, protein: 2, carbs: 60, fat: 25, sugar: 50, satFat: 12, salt: 2 } }).score).toBeLessThan(30)
  })
})

import { parseAiJson } from './cloudAi'
describe('AI answer parsing', () => {
  it('reads JSON even with text or code fences around it', () => {
    const r = parseAiJson('Hier ist die Analyse:\n```json\n{"items":[{"name":"Reis","grams":"180","kcal":234,"protein":4.8,"carbs":51,"fat":0.5},{"name":"","grams":10}],"confidence":0.8}\n```')!
    expect(r.items).toEqual([{ name: 'Reis', count: 1, grams: 180, kcal: 234, protein: 4.8, carbs: 51, fat: 0.5 }])
    expect(r.confidence).toBe(0.8)
  })
  it('keeps how many pieces there are', () => {
    const r = parseAiJson('{"items":[{"name":"Apfel","count":3,"grams":540,"kcal":281,"protein":1.6,"carbs":76,"fat":1}],"confidence":0.9}')!
    expect(r.items[0].count).toBe(3)
    expect(r.items[0].grams).toBe(540)
  })
  it('returns null for garbage', () => {
    expect(parseAiJson('Ich sehe kein Essen.')).toBeNull()
  })
})

import { adviceFor } from './health'
describe('how often to eat', () => {
  const food = (p: Partial<Food['per100']>): Food => ({ id: 'x', name: 'x', source: 'off', per100: { kcal: 300, protein: 5, carbs: 50, fat: 10, ...p } }) as Food
  it('maps score bands to a frequency', () => {
    expect(adviceFor(90, food({}), []).title).toBe('Täglich')
    expect(adviceFor(65, food({}), []).title).toBe('Mehrmals pro Woche')
    expect(adviceFor(50, food({}), []).title).toBe('1–2× pro Woche')
    expect(adviceFor(30, food({}), []).title).toBe('Höchstens 1× pro Woche')
    expect(adviceFor(10, food({}), []).title).toBe('Möglichst meiden')
  })
  it('explains sugar against the daily limit', () => {
    const a = adviceFor(20, food({ sugar: 50 }), ['Viel Zucker'])
    expect(a.tip).toContain('100 %')
  })
})
