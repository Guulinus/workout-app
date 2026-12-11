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
  /** when the set behind this rank was lifted */
  at?: number
  /** from this moment the rank starts to fade if the group is not trained again */
  fadesAt?: number
}

const DAY = 86_400_000
/** a lift counts in full for six weeks … */
export const GRACE_DAYS = 42
/** … then loses one division (a third of a tier) every three weeks, at most one whole tier */
const FADE_DAYS_PER_DIVISION = 21

/** How much an old lift has faded, in score units. */
export function fade(ageMs: number): number {
  const over = ageMs / DAY - GRACE_DAYS
  if (over <= 0) return 0
  return Math.min(1, over / FADE_DAYS_PER_DIVISION / 3)
}

/** e1RM stops growing after 12 reps: 30 light reps are endurance, not strength. */
const MAX_RM_REPS = 12

/** Score of one set for its exercise (undefined if we have no standard). */
export function setScore(ex: Exercise, reps: number, weightKg: number | undefined, profile: Pick<Profile, 'weightKg' | 'sex'>): number | undefined {
  const pattern = ex.pattern
  if (!pattern || reps <= 0) return undefined
  const sexF = profile.sex === 'female' ? 0.65 : 1
  const bw = Math.max(30, profile.weightKg)
  const mult = BW_MULT[ex.id]
  const repStd = REPS_STD[pattern]
  const bwScore = (r: number) => scoreFrom(r * mult, repStd!.map((v) => Math.max(1, v * (profile.sex === 'female' ? 0.6 : 1))))
  if (weightKg && weightKg > 0) {
    // weighted pull-ups, dips, push-ups: the extra weight turns into extra bodyweight reps
    if (mult !== undefined && repStd) {
      const e1rm = oneRepMax(bw + weightKg, Math.min(reps, MAX_RM_REPS))
      const repsAtBw = Math.max(reps, (e1rm / bw - 1) * 30)
      return bwScore(repsAtBw)
    }
    const std = WEIGHT_STD[pattern]
    if (!std) return undefined
    const ratio = oneRepMax(weightKg, Math.min(reps, MAX_RM_REPS)) / bw
    const scaled = std.map((v) => v * equipmentFactor(ex, pattern) * sexF)
    return scoreFrom(ratio, scaled)
  }
  if (mult === undefined || !repStd) return undefined
  return bwScore(reps)
}

/**
 * Your current rank per muscle group and overall. Each group counts its best set, but lifts
 * older than six weeks slowly fade: stop training a group and its rank goes down step by step,
 * lift it again and it comes straight back.
 */
export function computeRanks(sessions: Session[], catalog: Map<string, Exercise>, profile: Pick<Profile, 'weightKg' | 'sex'>, now = Date.now()): { groups: GroupRank[]; overall: number } {
  const best = new Map<RankGroup, GroupRank>()
  for (const s of sessions) {
    if (!s.endedAt) continue
    const at = s.endedAt
    const minus = fade(now - at)
    for (const e of s.exercises) {
      const ex = catalog.get(e.exerciseId)
      const group = ex?.pattern ? PATTERN_GROUP[ex.pattern] : undefined
      if (!ex || !group) continue
      for (const set of e.sets) {
        if (!set.done) continue
        const raw = setScore(ex, set.reps, set.weightKg, profile)
        if (raw === undefined) continue
        const sc = Math.max(0, raw - minus)
        const cur = best.get(group)
        if (!cur || sc > cur.score) best.set(group, { group, score: sc, bestExercise: ex.id, detail: setDetail(ex, set.reps, set.weightKg), at, fadesAt: at + GRACE_DAYS * DAY })
      }
    }
  }
  const groups = (Object.keys(GROUP_DE) as RankGroup[]).map((g) => best.get(g) ?? { group: g, score: 0 })
  const trained = groups.filter((g) => g.score > 0)
  // overall: average over all six groups, so neglecting a muscle group costs rank
  const overall = trained.length ? groups.reduce((a, g) => a + g.score, 0) / groups.length : 0
  return { groups, overall }
}

// ---------- saved rank state: what you had, so ups and downs can be shown ----------

export interface RankChange {
  at: number
  /** a muscle group or 'overall' */
  what: RankGroup | 'overall'
  from: number
  to: number
}

export interface RankState {
  overall: number
  groups: Partial<Record<RankGroup, number>>
  history: RankChange[]
}

/** Label of a step number (tier × 3 + division). */
export function stepLabel(st: number): string {
  const i = Math.floor(st / 3)
  return tierOf(i === 0 ? 0 : i === TIERS.length - 1 ? i : i + (st % 3) / 3 + 0.001).label
}

/**
 * Compares the current ranks with the saved ones. Returns the new state and what changed,
 * or null when nothing changed. The first time nothing counts as a change.
 */
export function diffRanks(prev: RankState | undefined, cur: { groups: GroupRank[]; overall: number }, now = Date.now()): { state: RankState; changes: RankChange[] } | null {
  const groups: Partial<Record<RankGroup, number>> = {}
  for (const g of cur.groups) groups[g.group] = step(g.score)
  const overall = step(cur.overall)
  if (!prev) return { state: { overall, groups, history: [] }, changes: [] }
  const changes: RankChange[] = []
  if (overall !== prev.overall) changes.push({ at: now, what: 'overall', from: prev.overall, to: overall })
  for (const g of Object.keys(groups) as RankGroup[]) {
    const before = prev.groups[g] ?? 0
    if (groups[g] !== before) changes.push({ at: now, what: g, from: before, to: groups[g]! })
  }
  if (!changes.length) return null
  return { state: { overall, groups, history: [...changes, ...prev.history].slice(0, 60) }, changes }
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
export const STARTER: Record<RankGroup, string> = {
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

/** Patterns that count for a muscle group. */
export const GROUP_PATTERNS: Record<RankGroup, Pattern[]> = (() => {
  const m = { chest: [], shoulders: [], back: [], legs: [], hips: [], arms: [] } as Record<RankGroup, Pattern[]>
  for (const [p, g] of Object.entries(PATTERN_GROUP)) m[g!].push(p as Pattern)
  return m
})()

/** "8 × 62,5 kg", "12 Wdh.", "8 Wdh. +10 kg" (bodyweight with a vest) */
export function setDetail(ex: Exercise, reps: number, weightKg?: number): string {
  if (!weightKg) return `${reps} Wdh.`
  const kg = weightKg.toLocaleString('de-CH')
  return ex.load === 'weight' ? `${reps} × ${kg} kg` : `${reps} Wdh. +${kg} kg`
}

export interface Requirement {
  /** "8 × 62,5 kg", "18 Wdh. am Stück" */
  text: string
  reps: number
  kg?: number
  /** bodyweight exercises: the same step with a weight vest, e.g. "oder 8 Wdh. +7,5 kg" */
  vest?: { reps: number; kg: number; text: string }
  /** dumbbells / kettlebells are logged per hand */
  perHand?: boolean
}

/** Can this exercise move a rank at all (do we have a standard for it)? */
export function ranksWith(ex: Exercise): boolean {
  if (!ex.pattern || !PATTERN_GROUP[ex.pattern]) return false
  if (BW_MULT[ex.id] !== undefined && REPS_STD[ex.pattern]) return true
  return ex.load === 'weight' && !!WEIGHT_STD[ex.pattern]
}

/**
 * What one set of this exercise needs to reach a score.
 * Weighted: the weight for `reps` repetitions. Bodyweight: reps in a row.
 */
export function requirement(ex: Exercise, score: number, profile: Pick<Profile, 'weightKg' | 'sex'>, reps = 8): Requirement | undefined {
  const pattern = ex.pattern
  if (!pattern) return undefined
  const mult = BW_MULT[ex.id]
  const repStd = REPS_STD[pattern]
  if (mult !== undefined && repStd) {
    const scaled = repStd.map((v) => Math.max(1, v * (profile.sex === 'female' ? 0.6 : 1)))
    const need = Math.max(1, Math.ceil(valueFor(score, scaled) / mult - 1e-9))
    // the same as fewer reps with extra weight (the inverse of how setScore counts a vest)
    const bw = Math.max(30, profile.weightKg)
    const r = Math.max(3, Math.min(MAX_RM_REPS, reps))
    let vest: Requirement['vest']
    if (need > r) {
      const kg = Math.max(2.5, Math.ceil(((bw * (1 + need / 30)) / (1 + r / 30) - bw) / 2.5 - 1e-9) * 2.5)
      vest = { reps: r, kg, text: `oder ${r} Wdh. +${kg.toLocaleString('de-CH')} kg` }
    }
    return { text: `${need} Wdh. am Stück`, reps: need, vest }
  }
  const std = WEIGHT_STD[pattern]
  if (!std || ex.load !== 'weight') return undefined
  const sexF = profile.sex === 'female' ? 0.65 : 1
  const scaled = std.map((v) => v * equipmentFactor(ex, pattern) * sexF)
  const e1rm = valueFor(score, scaled) * Math.max(30, profile.weightKg)
  const r = Math.max(1, Math.min(MAX_RM_REPS, reps))
  const small = ex.requires.includes('dumbbell') || ex.requires.includes('kettlebell')
  // weights you can actually load: dumbbells 1 kg, kettlebells 4 kg, bars and machines 2.5 kg
  const stepKg = ex.requires.includes('kettlebell') ? 4 : small ? 1 : 2.5
  const kg = Math.max(stepKg, Math.ceil((r <= 1 ? e1rm : e1rm / (1 + r / 30)) / stepKg - 1e-9) * stepKg)
  return { text: `${r} × ${kg.toLocaleString('de-CH')} kg${small ? ' pro Hand' : ''}`, reps: r, kg, perHand: small }
}


/**
 * What you need to do in one set to reach the next division of a group.
 * Uses your best exercise of the group, so the hint fits your training.
 */
export function stepHint(g: GroupRank, catalog: Map<string, Exercise>, profile: Pick<Profile, 'weightKg' | 'sex'>, lastReps = 8): StepHint | undefined {
  // a hair above the boundary, so rounding never lands back on the current step
  const target = nextStepScore(g.score) + 1e-6
  const next = tierOf(target).label
  const ex = catalog.get(g.bestExercise ?? STARTER[g.group])
  if (!ex) return undefined
  const r = requirement(ex, target, profile, lastReps)
  return r && { exerciseId: ex.id, text: r.text, next }
}

/** Score where the next tier (e.g. Gold I) starts. */
export function nextTierScore(score: number): number {
  return Math.min(TIERS.length - 1, Math.floor(score) + 1)
}

/**
 * The quickest way to the next overall rank: lift the weakest groups one step at a time
 * (the overall rank is the average of all six groups).
 */
export function overallPath(groups: GroupRank[]): { group: RankGroup; to: number }[] {
  const scores = new Map(groups.map((g) => [g.group, g.score]))
  const total = () => [...scores.values()].reduce((a, b) => a + b, 0) / groups.length
  const goal = step(total()) + 1
  const steps = new Map<RankGroup, number>()
  for (let i = 0; i < 24 && step(total()) < goal; i++) {
    const [g, sc] = [...scores.entries()].sort((a, b) => a[1] - b[1])[0]
    if (sc >= TIERS.length - 1) break
    const to = nextStepScore(sc)
    scores.set(g, to + 1e-6)
    steps.set(g, to)
  }
  return [...steps.entries()].map(([group, to]) => ({ group, to }))
}
