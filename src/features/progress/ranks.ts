// Strength ranks: how strong you are relative to your body weight, per muscle group and overall.
import type { Exercise, Pattern, Profile, Session } from '@/lib/types'
import { oneRepMax } from '@/features/plan/progression'

export const TIERS = [
  { name: 'Neuling', color: '#8e8e93' },
  { name: 'Eisen', color: '#9aa0a6' },
  { name: 'Bronze', color: '#c27a4a' },
  { name: 'Silber', color: '#b8c2cc' },
  { name: 'Gold', color: '#f2c14e' },
  { name: 'Platin', color: '#4fd1c5' },
  { name: 'Diamant', color: '#7aa7ff' },
  { name: 'Elite', color: '#ff5c8a' },
] as const

export type RankGroup = 'chest' | 'shoulders' | 'back' | 'legs' | 'hips' | 'arms'

export const GROUP_DE: Record<RankGroup, string> = {
  chest: 'Brust',
  shoulders: 'Schultern',
  back: 'Rücken',
  legs: 'Beine',
  hips: 'Hüfte und Po',
  arms: 'Arme',
}

const PATTERN_GROUP: Partial<Record<Pattern, RankGroup>> = {
  push_h: 'chest',
  chest_iso: 'chest',
  push_v: 'shoulders',
  shoulders: 'shoulders',
  pull_h: 'back',
  pull_v: 'back',
  squat: 'legs',
  lunge: 'legs',
  legs_iso: 'legs',
  hinge: 'hips',
  biceps: 'arms',
  triceps: 'arms',
}

/** e1RM / body weight needed for Eisen … Elite (men, barbell). */
const WEIGHT_STD: Partial<Record<Pattern, number[]>> = {
  squat: [0.6, 0.85, 1.1, 1.35, 1.6, 1.9, 2.2],
  hinge: [0.7, 1.0, 1.3, 1.6, 1.9, 2.2, 2.5],
  lunge: [0.35, 0.5, 0.65, 0.8, 1.0, 1.2, 1.4],
  push_h: [0.45, 0.65, 0.85, 1.05, 1.25, 1.5, 1.75],
  push_v: [0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2],
  pull_h: [0.4, 0.6, 0.8, 1.0, 1.2, 1.4, 1.6],
  pull_v: [0.45, 0.65, 0.85, 1.05, 1.25, 1.45, 1.65],
  biceps: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8],
  triceps: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8],
  shoulders: [0.05, 0.08, 0.11, 0.14, 0.17, 0.2, 0.24],
  chest_iso: [0.1, 0.15, 0.2, 0.25, 0.3, 0.36, 0.42],
  legs_iso: [0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2],
}

/** Dumbbells/kettlebells are logged per hand; machines feel lighter. */
function equipmentFactor(ex: Exercise, pattern: Pattern): number {
  if (ex.requires.includes('barbell') || ex.requires.includes('ezbar')) return 1
  if (ex.requires.includes('dumbbell') || ex.requires.includes('kettlebell')) {
    if (pattern === 'shoulders' || pattern === 'chest_iso') return 1
    if (pattern === 'biceps' || pattern === 'triceps') return 0.45
    if (pattern === 'pull_h') return 0.45
    return 0.38
  }
  if (ex.requires.includes('machine')) return pattern === 'squat' ? 1.8 : 0.9
  return 1
}

/** Bodyweight moves: reps converted to "standard push-up / pull-up / squat" equivalents. */
const BW_MULT: Record<string, number> = {
  custom_wall_pushup: 0.25,
  'Incline_Push-Up': 0.5,
  custom_knee_pushup: 0.6,
  Pushups: 1,
  'Push-Ups_With_Feet_Elevated': 1.3,
  'Push-Ups_-_Close_Triceps_Position': 1.4,
  custom_archer_pushup: 2,
  'Single-Arm_Push-Up': 3,
  custom_pike_pushup: 1,
  'Handstand_Push-Ups': 2.5,
  'Scapular_Pull-Up': 0.15,
  'Band_Assisted_Pull-Up': 0.5,
  custom_negative_pullup: 0.4,
  'Chin-Up': 0.9,
  Pullups: 1,
  custom_towel_row: 0.4,
  Inverted_Row: 0.6,
  Bodyweight_Squat: 1,
  Split_Squats: 1.6,
  custom_bulgarian_split_squat: 2.4,
  custom_pistol_squat: 4,
  Butt_Lift_Bridge: 1,
  Single_Leg_Glute_Bridge: 1.8,
  custom_single_leg_rdl: 2.2,
  Bench_Dips: 0.6,
  'Dips_-_Triceps_Version': 1.2,
  'Dips_-_Chest_Version': 1.2,
}

const REPS_STD: Partial<Record<Pattern, number[]>> = {
  push_h: [5, 12, 20, 30, 40, 55, 70],
  push_v: [3, 8, 12, 18, 25, 32, 40],
  pull_v: [1, 3, 6, 9, 13, 17, 22],
  pull_h: [4, 8, 12, 18, 24, 30, 36],
  squat: [10, 20, 30, 45, 60, 80, 100],
  hinge: [10, 20, 30, 40, 55, 70, 90],
  triceps: [4, 8, 12, 18, 24, 30, 38],
}

/** Continuous score: 0 = Neuling … 7 = Elite (fraction = progress inside a tier). */
export function scoreFrom(value: number, std: number[]): number {
  if (value < std[0]) return Math.max(0, value / std[0])
  for (let i = 0; i < std.length - 1; i++) {
    if (value < std[i + 1]) return i + 1 + (value - std[i]) / (std[i + 1] - std[i])
  }
  return std.length
}

const ROMAN = ['I', 'II', 'III']

/** Tier with a division I to III inside it (like "Silber II"). */
export function tierOf(score: number) {
  const i = Math.min(TIERS.length - 1, Math.floor(score))
  const progress = i >= TIERS.length - 1 ? 1 : score - i
  const division = i === 0 || i === TIERS.length - 1 ? 0 : Math.min(2, Math.floor(progress * 3))
  const roman = i === 0 || i === TIERS.length - 1 ? '' : ROMAN[division]
  return { index: i, ...TIERS[i], progress, division, roman, label: roman ? `${TIERS[i].name} ${roman}` : TIERS[i].name }
}

/** Comparable step number (tier and division), used to detect a rank-up. */
export function step(score: number): number {
  const t = tierOf(score)
  return t.index * 3 + t.division
}

export interface GroupRank {
  group: RankGroup
  score: number
  /** exercise that gave the best score */
  bestExercise?: string
  detail?: string
}

/** Score of one set for its exercise (undefined if we have no standard). */
export function setScore(ex: Exercise, reps: number, weightKg: number | undefined, profile: Pick<Profile, 'weightKg' | 'sex'>): number | undefined {
  const pattern = ex.pattern
  if (!pattern || reps <= 0) return undefined
  const sexF = profile.sex === 'female' ? 0.65 : 1
  if (weightKg && weightKg > 0) {
    const std = WEIGHT_STD[pattern]
    if (!std) return undefined
    const ratio = oneRepMax(weightKg, reps) / Math.max(30, profile.weightKg)
    const scaled = std.map((v) => v * equipmentFactor(ex, pattern) * sexF)
    return scoreFrom(ratio, scaled)
  }
  const mult = BW_MULT[ex.id]
  const std = REPS_STD[pattern]
  if (mult === undefined || !std) return undefined
  const scaled = std.map((v) => Math.max(1, v * (profile.sex === 'female' ? 0.6 : 1)))
  return scoreFrom(reps * mult, scaled)
}

export function computeRanks(sessions: Session[], catalog: Map<string, Exercise>, profile: Pick<Profile, 'weightKg' | 'sex'>): { groups: GroupRank[]; overall: number } {
  const best = new Map<RankGroup, GroupRank>()
  for (const s of sessions) {
    if (!s.endedAt) continue
    for (const e of s.exercises) {
      const ex = catalog.get(e.exerciseId)
      const group = ex?.pattern ? PATTERN_GROUP[ex.pattern] : undefined
      if (!ex || !group) continue
      for (const set of e.sets) {
        if (!set.done) continue
        const sc = setScore(ex, set.reps, set.weightKg, profile)
        if (sc === undefined) continue
        const cur = best.get(group)
        if (!cur || sc > cur.score) best.set(group, { group, score: sc, bestExercise: ex.id, detail: set.weightKg ? `${set.reps} × ${set.weightKg} kg` : `${set.reps} Wdh.` })
      }
    }
  }
  const groups = (Object.keys(GROUP_DE) as RankGroup[]).map((g) => best.get(g) ?? { group: g, score: 0 })
  const trained = groups.filter((g) => g.score > 0)
  // overall: average over all six groups, so neglecting a muscle group costs rank
  const overall = trained.length ? groups.reduce((a, g) => a + g.score, 0) / groups.length : 0
  return { groups, overall }
}

/** Inverse of scoreFrom: the value needed for a score. */
export function valueFor(score: number, std: number[]): number {
  if (score <= 1) return score * std[0]
  const i = Math.floor(score)
  if (i >= std.length) return std[std.length - 1]
  return std[i - 1] + (score - i) * (std[i] - std[i - 1])
}

/** Score where the next division (or tier) starts. */
export function nextStepScore(score: number): number {
  const t = tierOf(score)
  if (t.index >= TIERS.length - 1) return TIERS.length - 1
  if (t.index === 0) return 1
  return t.index + (t.division + 1) / 3
}

/** A good exercise to rank up a group you have not trained yet (bodyweight, no equipment). */
const STARTER: Record<RankGroup, string> = {
  chest: 'Pushups',
  shoulders: 'custom_pike_pushup',
  back: 'Inverted_Row',
  legs: 'Bodyweight_Squat',
  hips: 'Butt_Lift_Bridge',
  arms: 'Bench_Dips',
}

export interface StepHint {
  exerciseId: string
  /** what to do, e.g. "18 Wdh. am Stück" or "8 × 62.5 kg" */
  text: string
  /** label of the next step, e.g. "Silber I" */
  next: string
}

/**
 * What you need to do in one set to reach the next division of a group.
 * Uses your best exercise of the group, so the hint fits your training.
 */
export function stepHint(g: GroupRank, catalog: Map<string, Exercise>, profile: Pick<Profile, 'weightKg' | 'sex'>, lastReps = 8): StepHint | undefined {
  const target = nextStepScore(g.score)
  const next = tierOf(target).label
  const ex = catalog.get(g.bestExercise ?? STARTER[g.group])
  if (!ex?.pattern) return undefined
  const pattern = ex.pattern
  const usesWeight = !!g.detail?.includes('kg')
  if (usesWeight) {
    const std = WEIGHT_STD[pattern]
    if (!std) return undefined
    const sexF = profile.sex === 'female' ? 0.65 : 1
    const scaled = std.map((v) => v * equipmentFactor(ex, pattern) * sexF)
    const e1rm = valueFor(target, scaled) * Math.max(30, profile.weightKg)
    const reps = Math.max(1, Math.min(12, lastReps))
    const kg = Math.ceil((reps <= 1 ? e1rm : e1rm / (1 + reps / 30)) / 1.25) * 1.25
    return { exerciseId: ex.id, text: `${reps} × ${kg.toLocaleString('de-CH')} kg`, next }
  }
  const mult = BW_MULT[ex.id]
  const std = REPS_STD[pattern]
  if (mult === undefined || !std) return undefined
  const scaled = std.map((v) => Math.max(1, v * (profile.sex === 'female' ? 0.6 : 1)))
  const reps = Math.ceil(valueFor(target, scaled) / mult - 1e-9)
  return { exerciseId: ex.id, text: `${reps} Wdh. am Stück`, next }
}
