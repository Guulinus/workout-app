import type { Food, Meal, Nutrients, PlanItem, Recipe, ShopCategory, ShoppingItem } from '@/lib/types'
import { uid } from '@/lib/id'

const r1 = (n: number) => Math.round(n * 10) / 10

/** Nutrients of ONE serving. */
export function perServing(r: Recipe): Nutrients {
  const t = r.ingredients.reduce(
    (a, i) => {
      const f = i.grams / 100
      return { kcal: a.kcal + i.per100.kcal * f, protein: a.protein + i.per100.protein * f, carbs: a.carbs + i.per100.carbs * f, fat: a.fat + i.per100.fat * f }
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )
  const s = Math.max(1, r.servings)
  return { kcal: Math.round(t.kcal / s), protein: r1(t.protein / s), carbs: r1(t.carbs / s), fat: r1(t.fat / s) }
}

export function servingGrams(r: Recipe): number {
  return Math.round(r.ingredients.reduce((a, i) => a + i.grams, 0) / Math.max(1, r.servings))
}

/** A recipe as a "food" (per 100 g), so it can be logged in the diary. */
export function recipeAsFood(r: Recipe): Food {
  const g = servingGrams(r)
  const n = perServing(r)
  const f = 100 / Math.max(1, g)
  return {
    id: r.id,
    name: r.name,
    per100: { kcal: Math.round(n.kcal * f), protein: r1(n.protein * f), carbs: r1(n.carbs * f), fat: r1(n.fat * f) },
    servingG: g,
    servingLabel: '1 Portion',
    source: 'custom',
  }
}

// ---------------------------------------------------------------------------
// Week plan generator
// ---------------------------------------------------------------------------
export const MEAL_SHARE: Record<Meal, number> = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snack: 0.1 }

export interface PlanPrefs {
  vegetarian?: boolean
  vegan?: boolean
  quickOnly?: boolean
  /** which meals to plan */
  meals?: Meal[]
}

export interface PlanTargets {
  kcal: number
  protein: number
}

function suits(r: Recipe, meal: Meal, p: PlanPrefs): boolean {
  if (!r.meals.includes(meal)) return false
  if (p.vegan && !r.tags.includes('vegan')) return false
  if (p.vegetarian && !r.tags.includes('vegetarian') && !r.tags.includes('vegan')) return false
  if (p.quickOnly && r.minutes > 20) return false
  return true
}

/** small deterministic PRNG so plans are reproducible in tests */
function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

/**
 * Picks recipes for every day and meal so that calories land close to the target
 * and protein is as high as possible, while keeping variety:
 * no recipe twice a day, and repeats within the week are penalized.
 * Servings are scaled in quarter steps (0.5 – 2.5) to hit the calories of each meal.
 */
export function generateWeekPlan(recipes: Recipe[], dates: string[], t: PlanTargets, prefs: PlanPrefs = {}, seed = 42, existing: PlanItem[] = []): PlanItem[] {
  const rand = rng(seed)
  const meals = prefs.meals ?? (['breakfast', 'lunch', 'dinner', 'snack'] as Meal[])
  const used = new Map<string, number>()
  for (const e of existing) used.set(e.recipeId, (used.get(e.recipeId) ?? 0) + 1)
  const proteinRatio = t.protein / Math.max(1, t.kcal) // g protein per kcal we aim for
  const out: PlanItem[] = []

  for (const date of dates) {
    const today = new Set(existing.filter((e) => e.date === date).map((e) => e.recipeId))
    for (const meal of meals) {
      if (existing.some((e) => e.date === date && e.meal === meal)) continue
      const goal = t.kcal * MEAL_SHARE[meal]
      let best: { r: Recipe; servings: number; score: number } | null = null
      for (const r of recipes) {
        if (!suits(r, meal, prefs) || today.has(r.id)) continue
        const n = perServing(r)
        if (n.kcal <= 0) continue
        const servings = Math.min(2.5, Math.max(0.5, Math.round((goal / n.kcal) * 4) / 4))
        const kcalErr = Math.abs(servings * n.kcal - goal) / goal
        const proteinScore = Math.min(1.5, n.protein / n.kcal / proteinRatio)
        const repeat = used.get(r.id) ?? 0
        // lower is better
        const score = kcalErr * 2 - proteinScore * 0.6 + repeat * 0.45 + rand() * 0.25 + (servings === 0.5 || servings === 2.5 ? 0.2 : 0)
        if (!best || score < best.score) best = { r, servings, score }
      }
      if (!best) continue
      out.push({ id: uid(), date, meal, recipeId: best.r.id, servings: best.servings })
      used.set(best.r.id, (used.get(best.r.id) ?? 0) + 1)
      today.add(best.r.id)
    }
  }
  return out
}

export function dayTotals(items: PlanItem[], byId: Map<string, Recipe>) {
  return items.reduce(
    (a, i) => {
      const r = byId.get(i.recipeId)
      if (!r) return a
      const n = perServing(r)
      return { kcal: a.kcal + n.kcal * i.servings, protein: a.protein + n.protein * i.servings }
    },
    { kcal: 0, protein: 0 },
  )
}

// ---------------------------------------------------------------------------
// Shopping list
// ---------------------------------------------------------------------------
const CATEGORY_ORDER: ShopCategory[] = ['produce', 'meat', 'dairy', 'grains', 'pantry', 'frozen', 'other']

/** Sum up all ingredients of the planned recipes (scaled by servings). */
export function shoppingFromPlan(items: PlanItem[], byId: Map<string, Recipe>): Omit<ShoppingItem, 'id' | 'checked'>[] {
  const map = new Map<string, Omit<ShoppingItem, 'id' | 'checked'>>()
  for (const it of items) {
    const r = byId.get(it.recipeId)
    if (!r) continue
    const factor = it.servings / Math.max(1, r.servings)
    for (const ing of r.ingredients) {
      const prev = map.get(ing.key)
      const grams = ing.grams * factor
      if (prev) prev.grams = (prev.grams ?? 0) + grams
      else map.set(ing.key, { key: ing.key, name: ing.name, grams, pieceG: ing.pieceG, category: ing.category })
    }
  }
  return [...map.values()]
    .map((i) => ({ ...i, grams: Math.ceil((i.grams ?? 0) / 5) * 5 }))
    .sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.name.localeCompare(b.name, 'de'))
}

/** "1.2 kg", "350 g", "≈ 3 Stück (180 g)" */
export function formatAmount(grams?: number, pieceG?: number): string {
  if (!grams) return ''
  const weight = grams >= 1000 ? `${(Math.round(grams / 100) / 10).toLocaleString('de-CH')} kg` : `${Math.round(grams)} g`
  if (pieceG && pieceG >= 20) {
    // whole pieces, rounded up (you can't buy half an egg); tiny overshoots don't count
    const pieces = Math.max(1, Math.ceil(grams / pieceG - 0.1))
    return `≈ ${pieces.toLocaleString('de-CH')} Stück (${weight})`
  }
  return weight
}

export function weekDates(monday: Date): string[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(d.getDate() + i)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  })
}

/** ISO week number */
export function isoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}
