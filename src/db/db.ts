import Dexie, { type EntityTable } from 'dexie'
import type { Exercise, Food, FoodEntry, Measurement, Plan, PlanItem, Profile, ProgressPhoto, Proof, Readiness, Recipe, Session, Settings, ShoppingItem, WaterDay, WeightEntry } from '@/lib/types'

export class ForgeDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>
  settings!: EntityTable<Settings, 'id'>
  plans!: EntityTable<Plan, 'id'>
  sessions!: EntityTable<Session, 'id'>
  weights!: EntityTable<WeightEntry, 'id'>
  readiness!: EntityTable<Readiness, 'date'>
  customExercises!: EntityTable<Exercise, 'id'>
  proofs!: EntityTable<Proof, 'id'>
  foods!: EntityTable<Food, 'id'>
  foodLog!: EntityTable<FoodEntry, 'id'>
  water!: EntityTable<WaterDay, 'date'>
  recipes!: EntityTable<Recipe, 'id'>
  mealPlan!: EntityTable<PlanItem, 'id'>
  shopping!: EntityTable<ShoppingItem, 'id'>
  measurements!: EntityTable<Measurement, 'id'>
  photos!: EntityTable<ProgressPhoto, 'id'>

  constructor() {
    super('forge')
    this.version(1).stores({
      profile: 'id',
      settings: 'id',
      plans: 'id, active, createdAt',
      sessions: 'id, startedAt, endedAt, planId',
      weights: 'id, date',
      readiness: 'date',
      customExercises: 'id',
    })
    this.version(2).stores({ proofs: 'id, sessionId, exerciseId, createdAt' })
    this.version(3).stores({ foods: 'id, barcode, lastUsed, favorite', foodLog: 'id, date, foodId', water: 'date' })
    this.version(4).stores({ recipes: 'id', mealPlan: 'id, date', shopping: 'id, key, checked' })
    this.version(5).stores({ measurements: 'id, date', photos: 'id, date' })
  }
}

export const db = new ForgeDB()

export const DEFAULT_SETTINGS: Settings = {
  id: 'app',
  theme: 'auto',
  accent: '#FF6A3D',
  units: 'kg',
  voice: true,
  sounds: true,
  autoRest: true,
  restDefaultSec: 90,
  geminiModel: 'gemini-flash-latest',
  waterGoalMl: 2500,
}

export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...((await db.settings.get('app')) ?? {}) }
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const current = await getSettings()
  await db.settings.put({ ...current, ...patch, id: 'app' })
}

export async function activePlan(): Promise<Plan | undefined> {
  return db.plans.where('active').equals(1).first()
}

/** Ask the browser to keep our data (no eviction). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist()
  } catch {
    /* ignore */
  }
  return false
}
