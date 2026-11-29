import type { Food, FoodEntry, Meal, Nutrients } from '@/lib/types'
import { uid } from '@/lib/id'

export const MEALS: { id: Meal; label: string }[] = [
  { id: 'breakfast', label: 'Frühstück' },
  { id: 'lunch', label: 'Mittagessen' },
  { id: 'dinner', label: 'Abendessen' },
  { id: 'snack', label: 'Snacks' },
]

export function mealForTime(d = new Date()): Meal {
  const h = d.getHours()
  if (h < 10) return 'breakfast'
  if (h < 14) return 'lunch'
  if (h >= 17 && h < 22) return 'dinner'
  return 'snack'
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** Nutrients for a given amount (g or ml) of a food. */
export function forAmount(per100: Nutrients, grams: number): Nutrients {
  const f = grams / 100
  return {
    kcal: Math.round(per100.kcal * f),
    protein: r1(per100.protein * f),
    carbs: r1(per100.carbs * f),
    fat: r1(per100.fat * f),
    sugar: per100.sugar !== undefined ? r1(per100.sugar * f) : undefined,
    fiber: per100.fiber !== undefined ? r1(per100.fiber * f) : undefined,
    salt: per100.salt !== undefined ? r1(per100.salt * f) : undefined,
  }
}

export function makeEntry(food: Food, grams: number, meal: Meal, date: string): FoodEntry {
  const n = forAmount(food.per100, grams)
  return { id: uid(), date, meal, foodId: food.id, name: food.brand ? `${food.name} (${food.brand})` : food.name, grams, kcal: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat, createdAt: Date.now() }
}

export function sumEntries(entries: Pick<FoodEntry, 'kcal' | 'protein' | 'carbs' | 'fat'>[]) {
  // sum exactly, round once at the end (rounding every step drifts over a day)
  const s = entries.reduce(
    (a, e) => ({ kcal: a.kcal + e.kcal, protein: a.protein + e.protein, carbs: a.carbs + e.carbs, fat: a.fat + e.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )
  return { kcal: Math.round(s.kcal), protein: r1(s.protein), carbs: r1(s.carbs), fat: r1(s.fat) }
}

/** kcal from macros (Atwater): used to sanity check data and for quick add. */
export function kcalFromMacros(protein: number, carbs: number, fat: number): number {
  return Math.round(protein * 4 + carbs * 4 + fat * 9)
}

export function fmt(n: number, digits = 0): string {
  return n.toLocaleString('de-CH', { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}

export interface Targets {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

/**
 * Training days get more energy, rest days less. Only carbohydrates change:
 * protein stays (muscle repair needs it every day) and fat stays (hormones).
 * Over a typical week the average stays close to the base target.
 */
export function dayTargets<T extends Targets>(base: T, kind: 'training' | 'rest', pct = 10): T {
  const delta = Math.round((base.kcal * pct) / 100) * (kind === 'training' ? 1 : -1)
  const carbs = Math.max(Math.round(base.carbs * 0.5), base.carbs + Math.round(delta / 4))
  return { ...base, carbs, kcal: base.kcal + (carbs - base.carbs) * 4 }
}
