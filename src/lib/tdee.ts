import type { Activity, Goal, Profile } from './types'
import { age } from '@/features/plan/generator'

const ACTIVITY: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very: 1.9,
}

export const ACTIVITY_DE: Record<Activity, string> = {
  sedentary: 'Kaum aktiv (Bürojob)',
  light: 'Leicht aktiv',
  moderate: 'Mässig aktiv',
  active: 'Sehr aktiv',
  very: 'Extrem aktiv (körperliche Arbeit)',
}

/** Mifflin-St Jeor basal metabolic rate (kcal/day). */
export function bmr(p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm' | 'birthYear'>): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * age(p)
  return Math.round(base + (p.sex === 'male' ? 5 : -161))
}

export function tdee(p: Profile): number {
  return Math.round(bmr(p) * ACTIVITY[p.activity])
}

const GOAL_FACTOR: Record<Goal, number> = {
  muscle: 1.1,
  fatloss: 0.8,
  strength: 1.05,
  fitness: 1,
  endurance: 1,
}

const PROTEIN_PER_KG: Record<Goal, number> = {
  muscle: 2.0,
  fatloss: 2.2,
  strength: 1.8,
  fitness: 1.6,
  endurance: 1.6,
}

export interface MacroTargets {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

/** Calories for your goal from a daily expenditure (more for muscle, less for fat loss). */
export function goalKcal(expenditure: number, goal: Goal): number {
  return Math.round((expenditure * GOAL_FACTOR[goal]) / 10) * 10
}

/** Protein from body weight and goal, fat about a quarter, the rest carbohydrates. */
export function macrosFor(kcal: number, p: Pick<Profile, 'weightKg' | 'goal'>): MacroTargets {
  const protein = Math.round(p.weightKg * PROTEIN_PER_KG[p.goal])
  const fat = Math.max(Math.round(p.weightKg * 0.6), Math.round((kcal * 0.27) / 9))
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return { kcal, protein, carbs, fat }
}

export function macroTargets(p: Profile): MacroTargets {
  return macrosFor(goalKcal(tdee(p), p.goal), p)
}

export function bmi(p: Pick<Profile, 'weightKg' | 'heightCm'>): number {
  const m = p.heightCm / 100
  return Math.round((p.weightKg / (m * m)) * 10) / 10
}
