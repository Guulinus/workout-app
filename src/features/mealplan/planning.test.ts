import { describe, expect, it } from 'vitest'
import { INGREDIENTS, RECIPES } from '@/data/recipes'
import { kcalFromMacros } from '@/features/nutrition/nutrients'
import { dayTotals, formatAmount, generateWeekPlan, isoWeek, perServing, shoppingFromPlan, weekDates } from './planning'

const byId = new Map(RECIPES.map((r) => [r.id, r]))
const dates = weekDates(new Date(2026, 10, 30)) // Monday 30.11.2026

describe('recipe data', () => {
  it('ingredients have plausible values (kcal ≈ macros)', () => {
    for (const [key, [name, kcal, p, c, f]] of Object.entries(INGREDIENTS)) {
      expect(Math.abs(kcalFromMacros(p, c, f) - kcal), `${key} ${name}`).toBeLessThan(Math.max(40, kcal * 0.15))
    }
  })
  it('every meal type has vegan and vegetarian options', () => {
    for (const meal of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
      expect(RECIPES.some((r) => r.meals.includes(meal) && r.tags.includes('vegan')), meal).toBe(true)
      expect(RECIPES.some((r) => r.meals.includes(meal) && (r.tags.includes('vegetarian') || r.tags.includes('vegan'))), meal).toBe(true)
    }
  })
  it('servings are sensible meals (150–900 kcal, snacks from 100)', () => {
    for (const r of RECIPES) {
      const n = perServing(r)
      expect(n.kcal, r.name).toBeGreaterThan(r.meals.includes('snack') ? 100 : 150)
      expect(n.kcal, r.name).toBeLessThan(900)
    }
  })
  it('high-protein tag is honest (≥ 20 % of kcal from protein)', () => {
    for (const r of RECIPES.filter((x) => x.tags.includes('highprotein'))) {
      const n = perServing(r)
      expect((n.protein * 4) / n.kcal, r.name).toBeGreaterThanOrEqual(0.2)
    }
  })
})

describe('week plan generator', () => {
  const targets = { kcal: 2600, protein: 150 }
  const plan = generateWeekPlan(RECIPES, dates, targets)

  it('fills every meal of every day', () => {
    expect(plan).toHaveLength(7 * 4)
  })
  it('lands close to the calorie target each day', () => {
    for (const d of dates) {
      const t = dayTotals(plan.filter((p) => p.date === d), byId)
      expect(t.kcal / targets.kcal, d).toBeGreaterThan(0.85)
      expect(t.kcal / targets.kcal, d).toBeLessThan(1.15)
    }
  })
  it('reaches most of the protein target on average', () => {
    const total = dates.reduce((a, d) => a + dayTotals(plan.filter((p) => p.date === d), byId).protein, 0)
    expect(total / 7 / targets.protein).toBeGreaterThan(0.8)
  })
  it('keeps variety: no recipe twice a day, max 3 times a week', () => {
    for (const d of dates) {
      const ids = plan.filter((p) => p.date === d).map((p) => p.recipeId)
      expect(new Set(ids).size).toBe(ids.length)
    }
    const counts = new Map<string, number>()
    for (const p of plan) counts.set(p.recipeId, (counts.get(p.recipeId) ?? 0) + 1)
    expect(Math.max(...counts.values())).toBeLessThanOrEqual(3)
  })
  it('respects vegan and keeps existing entries', () => {
    const existing = [{ id: 'x', date: dates[0], meal: 'lunch' as const, recipeId: 'recipe:bolognese', servings: 1 }]
    const vegan = generateWeekPlan(RECIPES, dates, targets, { vegan: true }, 7, existing)
    expect(vegan.every((p) => byId.get(p.recipeId)!.tags.includes('vegan'))).toBe(true)
    expect(vegan.some((p) => p.date === dates[0] && p.meal === 'lunch')).toBe(false)
  })
})

describe('shopping list', () => {
  it('sums ingredients across recipes, scaled by servings', () => {
    const items = shoppingFromPlan(
      [
        { id: 'a', date: dates[0], meal: 'dinner', recipeId: 'recipe:bolognese', servings: 2 }, // half the recipe
        { id: 'b', date: dates[1], meal: 'lunch', recipeId: 'recipe:tuna-pasta', servings: 2 },
      ],
      byId,
    )
    const onion = items.find((i) => i.key === 'onion')!
    expect(onion.grams).toBe(100) // 50 + 50
    expect(items[0].category).toBe('produce')
  })
  it('formats amounts', () => {
    expect(formatAmount(1250)).toBe('1.3 kg')
    expect(formatAmount(180, 60)).toBe('≈ 3 Stück (180 g)')
    expect(formatAmount(40)).toBe('40 g')
    expect(formatAmount(270, 60)).toBe('≈ 5 Stück (270 g)')
  })
  it('computes ISO weeks', () => {
    expect(isoWeek(new Date(2026, 10, 30))).toBe(49)
  })
})
