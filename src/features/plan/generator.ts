import { hasEquipment, isAllowed } from '@/lib/exercises'
import type { Exercise, Goal, Limitation, Pattern, Plan, PlanBasis, PlanDay, PlanExercise, Profile, Session, Split } from '@/lib/types'
import { oneRepMax } from './progression'
import { uid } from '@/lib/id'

// ---------- Templates ----------
type Template = { name: string; focus: string; slots: Pattern[] }

const FULLBODY: Template[] = [
  { name: 'Ganzkörper A', focus: 'Beine, Brust, Rücken', slots: ['squat', 'push_h', 'pull_h', 'hinge', 'core', 'shoulders', 'biceps', 'triceps'] },
  { name: 'Ganzkörper B', focus: 'Hüfte, Schultern, Rücken', slots: ['hinge', 'push_v', 'pull_v', 'lunge', 'core', 'chest_iso', 'triceps', 'calves'] },
  { name: 'Ganzkörper C', focus: 'Beine, Brust, Zug', slots: ['squat', 'push_h', 'pull_v', 'lunge', 'core', 'shoulders', 'biceps', 'conditioning'] },
]
const UPPER_A: Template = { name: 'Oberkörper A', focus: 'Brust, Rücken, Arme', slots: ['push_h', 'pull_h', 'push_v', 'pull_v', 'shoulders', 'biceps', 'triceps', 'core'] }
const LOWER_A: Template = { name: 'Unterkörper A', focus: 'Kniebeuge-Fokus', slots: ['squat', 'hinge', 'lunge', 'legs_iso', 'calves', 'core', 'core'] }
const UPPER_B: Template = { name: 'Oberkörper B', focus: 'Schultern, Zug, Brust', slots: ['push_v', 'pull_v', 'push_h', 'pull_h', 'chest_iso', 'triceps', 'biceps', 'shoulders'] }
const LOWER_B: Template = { name: 'Unterkörper B', focus: 'Hüft-Fokus', slots: ['hinge', 'squat', 'lunge', 'calves', 'core', 'legs_iso'] }
const PUSH: Template = { name: 'Push', focus: 'Brust, Schultern, Trizeps', slots: ['push_h', 'push_v', 'chest_iso', 'shoulders', 'triceps', 'push_h', 'core'] }
const PULL: Template = { name: 'Pull', focus: 'Rücken, Bizeps', slots: ['pull_v', 'pull_h', 'shoulders', 'biceps', 'pull_h', 'core'] }
const LEGS: Template = { name: 'Beine', focus: 'Beine, Po, Rumpf', slots: ['squat', 'hinge', 'lunge', 'legs_iso', 'calves', 'core'] }

/** When a slot has no candidate (missing equipment), try these patterns instead. */
const FALLBACK: Partial<Record<Pattern, Pattern[]>> = {
  chest_iso: ['push_h'],
  shoulders: ['push_v', 'pull_h'],
  biceps: ['pull_h', 'pull_v'],
  triceps: ['push_h'],
  legs_iso: ['lunge', 'squat'],
  calves: ['legs_iso', 'lunge'],
  pull_v: ['pull_h'],
  pull_h: ['pull_v'],
  push_v: ['push_h'],
  conditioning: ['core'],
}

/** Good starting point on bodyweight progression ladders, per experience. */
const BODYWEIGHT_START: Partial<Record<Pattern, Record<Profile['experience'], string>>> = {
  push_h: { beginner: 'custom_knee_pushup', intermediate: 'Pushups', advanced: 'Push-Ups_With_Feet_Elevated' },
  push_v: { beginner: 'custom_pike_pushup', intermediate: 'custom_pike_pushup', advanced: 'Handstand_Push-Ups' },
  pull_v: { beginner: 'custom_negative_pullup', intermediate: 'Chin-Up', advanced: 'Pullups' },
  pull_h: { beginner: 'custom_towel_row', intermediate: 'Inverted_Row', advanced: 'Inverted_Row' },
  squat: { beginner: 'Bodyweight_Squat', intermediate: 'Split_Squats', advanced: 'custom_bulgarian_split_squat' },
  hinge: { beginner: 'Butt_Lift_Bridge', intermediate: 'Single_Leg_Glute_Bridge', advanced: 'custom_single_leg_rdl' },
}

// ---------- Volume per goal ----------
type Dose = { sets: number; repMin: number; repMax: number; rest: number }
export const DOSES: Record<Goal, { main: Dose; acc: Dose }> = {
  muscle: { main: { sets: 3, repMin: 6, repMax: 10, rest: 120 }, acc: { sets: 3, repMin: 10, repMax: 15, rest: 75 } },
  strength: { main: { sets: 4, repMin: 4, repMax: 6, rest: 180 }, acc: { sets: 3, repMin: 8, repMax: 12, rest: 90 } },
  fatloss: { main: { sets: 3, repMin: 8, repMax: 12, rest: 75 }, acc: { sets: 3, repMin: 12, repMax: 15, rest: 45 } },
  fitness: { main: { sets: 3, repMin: 8, repMax: 12, rest: 90 }, acc: { sets: 2, repMin: 12, repMax: 15, rest: 60 } },
  endurance: { main: { sets: 3, repMin: 12, repMax: 20, rest: 45 }, acc: { sets: 2, repMin: 15, repMax: 20, rest: 30 } },
}

export function age(profile: Pick<Profile, 'birthYear'>, now = new Date()): number {
  return now.getFullYear() - profile.birthYear
}

export function exerciseCount(minutes: number): number {
  return Math.max(3, Math.min(8, Math.round((minutes - 5) / 9)))
}

export function chooseSplit(days: number): Split {
  if (days <= 3) return 'fullbody'
  if (days === 4) return 'upperlower'
  return 'ppl'
}

function templatesFor(days: number): { t: Template; variant: number }[] {
  const d = Math.max(1, Math.min(6, days))
  if (d <= 3) return FULLBODY.slice(0, d).map((t) => ({ t, variant: 0 }))
  if (d === 4) return [UPPER_A, LOWER_A, UPPER_B, LOWER_B].map((t, i) => ({ t, variant: i >= 2 ? 1 : 0 }))
  if (d === 5) return [PUSH, PULL, LEGS, UPPER_B, LOWER_B].map((t) => ({ t, variant: 0 }))
  return [PUSH, PULL, LEGS, PUSH, PULL, LEGS].map((t, i) => ({ t: i >= 3 ? { ...t, name: `${t.name} B` } : { ...t, name: `${t.name} A` }, variant: i >= 3 ? 1 : 0 }))
}

export function effectiveLimitations(profile: Profile): Limitation[] {
  const l = new Set(profile.limitations)
  if (age(profile) >= 55) l.add('impact')
  return [...l]
}

export function blockLengthFor(profile: Profile): number {
  if (age(profile) >= 50) return 4
  return profile.experience === 'beginner' ? 6 : 5
}

/** Candidates for a pattern, best first. Deterministic. */
export function candidates(pattern: Pattern, profile: Profile, catalog: Map<string, Exercise>, known?: Map<string, number>): Exercise[] {
  const lim = effectiveLimitations(profile)
  const list = [...catalog.values()].filter(
    (e) => e.curated && e.pattern === pattern && hasEquipment(e, profile.equipment) && isAllowed(e, lim),
  )
  const preferWeight = profile.goal !== 'endurance'
  const score = (e: Exercise) => {
    let s = 0
    if (e.core) s += 3
    if (preferWeight && e.load === 'weight') s += 2
    // exercises you already do (and know your weights for) come first
    if (known?.has(e.id)) s += 2.5
    if (e.requires.includes('machine') && !profile.equipment.includes('machine')) s -= 5
    // prefer free weights over machines slightly
    if (e.requires.includes('machine') || e.requires.includes('cable')) s -= 0.5
    const levelIdx = { beginner: 0, intermediate: 1, expert: 2 }[e.level]
    const expIdx = { beginner: 0, intermediate: 1, advanced: 2 }[profile.experience]
    // too hard is worse than too easy: a beginner should not start with expert lifts
    s -= levelIdx > expIdx ? (levelIdx - expIdx) * 1.2 : (expIdx - levelIdx) * 0.3
    return s
  }
  return list.sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))
}

function pickBodyweightStart(pattern: Pattern, profile: Profile, list: Exercise[]): Exercise | undefined {
  const startId = BODYWEIGHT_START[pattern]?.[profile.experience]
  if (!startId) return undefined
  const allowed = new Set(list.map((e) => e.id))
  if (allowed.has(startId)) return list.find((e) => e.id === startId)
  return undefined
}

// ---------- Starting weights ----------
// Rough load as a fraction of body weight for an intermediate man at ~8–10 reps.
// Dumbbell values are per hand. Adjusted for experience and sex, then rounded.
const RATIOS: Record<'barbell' | 'dumbbell' | 'kettlebell' | 'machine', Partial<Record<Pattern, number>>> = {
  barbell: { squat: 0.9, hinge: 0.9, push_h: 0.7, pull_h: 0.6, push_v: 0.45, lunge: 0.5, biceps: 0.3, triceps: 0.25 },
  dumbbell: { squat: 0.2, hinge: 0.25, push_h: 0.25, pull_h: 0.3, push_v: 0.17, lunge: 0.15, biceps: 0.1, triceps: 0.08, shoulders: 0.05, chest_iso: 0.1, calves: 0.2 },
  kettlebell: { squat: 0.2, hinge: 0.25, push_v: 0.15, pull_h: 0.2 },
  machine: { push_h: 0.6, pull_v: 0.6, pull_h: 0.6, squat: 1.5, legs_iso: 0.4, triceps: 0.3, shoulders: 0.1, core: 0.3, chest_iso: 0.4, biceps: 0.25 },
}
const STEP = { barbell: 2.5, dumbbell: 1, kettlebell: 4, machine: 5 }

export function startingWeight(ex: Exercise, pattern: Pattern, profile: Profile): number | undefined {
  const kind = ex.requires.includes('barbell') || ex.requires.includes('ezbar')
    ? 'barbell'
    : ex.requires.includes('dumbbell')
      ? 'dumbbell'
      : ex.requires.includes('kettlebell')
        ? 'kettlebell'
        : ex.requires.includes('machine') || ex.requires.includes('cable')
          ? 'machine'
          : null
  if (!kind) return undefined
  const ratio = RATIOS[kind][pattern]
  if (!ratio) return undefined
  const exp = { beginner: 0.55, intermediate: 1, advanced: 1.3 }[profile.experience]
  const sex = profile.sex === 'female' ? 0.65 : 1
  const older = age(profile) >= 60 ? 0.85 : 1
  let kg = profile.weightKg * ratio * exp * sex * older
  const step = STEP[kind]
  kg = Math.max(step, Math.round(kg / step) * step)
  if (kind === 'barbell') kg = Math.max(20, kg) // empty bar
  if (kind === 'kettlebell') kg = Math.max(8, kg)
  if (kind === 'dumbbell' && profile.maxDumbbellKg && !profile.equipment.includes('machine')) kg = Math.min(kg, profile.maxDumbbellKg)
  return kg
}

export interface GenerateOptions {
  block?: number
  now?: number
  /** your best recent estimated max per exercise (kg), see bestLifts() */
  history?: Map<string, number>
}

/** What the plan depends on: when one of these changes, the plan should be made again. */
/** Bump when the generator gets clearly better: older plans are offered an update once. */
export const PLAN_VERSION = 2

export function planBasis(p: Profile): PlanBasis {
  return { v: PLAN_VERSION, goal: p.goal, days: p.daysPerWeek, minutes: p.minutesPerSession, equipment: [...p.equipment].sort().join(','), limitations: [...p.limitations].sort().join(','), experience: p.experience }
}

/** Human readable list of what changed since the plan was made (empty = still fits). */
export function basisChanges(plan: Plan, p: Profile): string[] {
  const b = plan.basis
  const now = planBasis(p)
  if (!b) return plan.days.length !== p.daysPerWeek ? ['Tage pro Woche'] : []
  const out: string[] = []
  if (b.goal !== now.goal) out.push('Ziel')
  if (b.days !== now.days) out.push('Tage pro Woche')
  if (b.minutes !== now.minutes) out.push('Trainingsdauer')
  if (b.equipment !== now.equipment) out.push('Equipment')
  if (b.limitations !== now.limitations) out.push('Beschwerden')
  if (b.experience !== now.experience) out.push('Erfahrung')
  return out
}

/**
 * Your best estimated one-rep max per exercise over the last 12 weeks,
 * so a new plan starts with weights that fit you instead of a formula.
 */
export function bestLifts(sessions: Session[], now = Date.now()): Map<string, number> {
  const m = new Map<string, number>()
  const from = now - 84 * 86_400_000
  for (const s of sessions) {
    if (!s.endedAt || s.startedAt < from) continue
    for (const e of s.exercises) {
      for (const set of e.sets) {
        if (!set.done || !set.weightKg || set.reps < 1) continue
        const rm = oneRepMax(set.weightKg, Math.min(12, set.reps))
        if (rm > (m.get(e.exerciseId) ?? 0)) m.set(e.exerciseId, rm)
      }
    }
  }
  return m
}

function equipmentStep(ex: Exercise): number {
  if (ex.requires.includes('barbell') || ex.requires.includes('ezbar')) return 2.5
  if (ex.requires.includes('kettlebell')) return 4
  if (ex.requires.includes('dumbbell')) return 1
  return 2.5
}

/** Working weight for the top of the rep range with one or two reps in reserve. */
export function weightFromMax(e1rm: number, repMax: number, ex: Exercise): number {
  const step = equipmentStep(ex)
  return Math.max(step, Math.floor(e1rm / (1 + (repMax + 1) / 30) / step) * step)
}

/**
 * An extra exercise that is another day's main lift (e.g. deadlifts as an extra on day A and
 * as the main lift on day B) is swapped for a different one of the same pattern.
 */
function dedupeAccessories(days: PlanDay[], profile: Profile, catalog: Map<string, Exercise>, history?: Map<string, number>): PlanDay[] {
  const mains = new Set(days.flatMap((d) => d.exercises.slice(0, 2).map((e) => e.exerciseId)))
  return days.map((d) => {
    const inDay = new Set(d.exercises.map((e) => e.exerciseId))
    return {
      ...d,
      exercises: d.exercises.map((e, i) => {
        if (i < 2 || !mains.has(e.exerciseId) || !e.pattern) return e
        const alt = candidates(e.pattern, profile, catalog, history).find((x) => !mains.has(x.id) && !inDay.has(x.id) && x.load === catalog.get(e.exerciseId)?.load)
        if (!alt) return e
        inDay.add(alt.id)
        const rm = history?.get(alt.id)
        const weightKg = alt.load === 'weight' ? (rm ? weightFromMax(rm, e.repMax, alt) : startingWeight(alt, e.pattern, profile)) : undefined
        return { ...e, exerciseId: alt.id, weightKg }
      }),
    }
  })
}

// ---------- weekly volume ----------
export type VolumeGroup = 'chest' | 'back' | 'shoulders' | 'legs' | 'hips' | 'arms' | 'core' | 'calves'
export const VOLUME_DE: Record<VolumeGroup, string> = { chest: 'Brust', back: 'Rücken', shoulders: 'Schultern', legs: 'Beine', hips: 'Po und Beinbeuger', arms: 'Arme', core: 'Rumpf', calves: 'Waden' }
const VOLUME_OF: Partial<Record<Pattern, VolumeGroup>> = {
  push_h: 'chest', chest_iso: 'chest', push_v: 'shoulders', shoulders: 'shoulders', pull_h: 'back', pull_v: 'back',
  squat: 'legs', lunge: 'legs', legs_iso: 'legs', hinge: 'hips', biceps: 'arms', triceps: 'arms', core: 'core', calves: 'calves',
}
const BIG: VolumeGroup[] = ['chest', 'back', 'shoulders', 'legs', 'hips']

/** Hard sets per muscle group and week that build muscle without wearing you out. */
export function volumeRange(goal: Goal, experience: Profile['experience']): { min: number; max: number } {
  const lvl = { beginner: 0, intermediate: 1, advanced: 2 }[experience]
  const min = { muscle: [8, 10, 12], strength: [6, 8, 10], fatloss: [6, 8, 9], fitness: [4, 6, 8], endurance: [4, 5, 6] }[goal][lvl]
  return { min, max: Math.min(22, min + 8) }
}

export function volumeGroupOf(pattern?: Pattern): VolumeGroup | undefined {
  return pattern ? VOLUME_OF[pattern] : undefined
}

/** Sets per muscle group in one week of the plan. */
export function weeklyVolume(plan: Pick<Plan, 'days'>): Record<VolumeGroup, number> {
  const v: Record<VolumeGroup, number> = { chest: 0, back: 0, shoulders: 0, legs: 0, hips: 0, arms: 0, core: 0, calves: 0 }
  for (const d of plan.days) for (const e of d.exercises) {
    const g = volumeGroupOf(e.pattern)
    if (g) v[g] += e.sets
  }
  return v
}

/**
 * Evens out the week: muscle groups with too few sets get extra sets (as far as the
 * session length allows), groups with far too many lose accessory sets.
 */
export function balanceVolume(days: PlanDay[], profile: Profile): PlanDay[] {
  const { min, max } = volumeRange(profile.goal, profile.experience)
  const budget = Math.max(9, Math.floor(profile.minutesPerSession / 2.7))
  const out = days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e })) }))
  const daySets = (d: PlanDay) => d.exercises.reduce((a, e) => a + e.sets, 0)
  const full = new Set<VolumeGroup>()
  for (let round = 0; round < 60; round++) {
    const vol = weeklyVolume({ days: out })
    const low = BIG.filter((g) => !full.has(g) && vol[g] > 0 && vol[g] < min).sort((a, b) => vol[a] - vol[b])[0]
    if (!low) break
    // add a set to the exercise of that group with the fewest sets, on a day with room
    const cands = out.flatMap((d) => d.exercises.map((e, i) => ({ d, e, i }))).filter(({ d, e }) => volumeGroupOf(e.pattern) === low && !e.seconds && e.sets < (e.pattern && ['squat', 'hinge'].includes(e.pattern) ? 5 : 4) && daySets(d) < budget)
    const pick = cands.sort((a, b) => a.e.sets - b.e.sets || b.i - a.i)[0]
    if (!pick) {
      full.add(low) // no room left for this group: go on with the others
      continue
    }
    pick.e.sets += 1
  }
  for (const g of BIG) {
    let guard = 0
    while (weeklyVolume({ days: out })[g] > max && guard++ < 20) {
      const acc = out.flatMap((d) => d.exercises.filter((e, i) => i >= 2 && volumeGroupOf(e.pattern) === g && e.sets > 2)).sort((a, b) => b.sets - a.sets)[0]
      if (!acc) break
      acc.sets -= 1
    }
  }
  return out
}

/** What you have to set up for an exercise: one station per training is easiest. */
export function setupOf(e: Exercise): string {
  const r = e.requires
  if (r.includes('barbell') || r.includes('ezbar')) return 'barbell'
  if (r.includes('dumbbell')) return 'dumbbell'
  if (r.includes('kettlebell')) return 'kettlebell'
  if (r.includes('machine')) return 'machine'
  if (r.includes('cable')) return 'cable'
  if (r.includes('bands')) return 'bands'
  if (r.includes('pullupbar')) return 'bar'
  return 'body'
}

/** The heaviest lifts: as the main lift of a day yes, as an extra after squats no. */
const HEAVY = new Set(['Barbell_Deadlift', 'Barbell_Squat', 'Sumo_Deadlift', 'Front_Barbell_Squat'])

/**
 * Among the good candidates (close to the best), the ones that use what you already set up
 * today come first, e.g. barbell rows after barbell squats instead of switching to dumbbells.
 */
function preferSetup(list: Exercise[], today: Map<string, number>, isMain: boolean): Exercise[] {
  let out = list
  if (!isMain) {
    const light = out.filter((e) => !HEAVY.has(e.id))
    if (light.length) out = [...light, ...out.filter((e) => HEAVY.has(e.id))]
  }
  if (!today.size || out.length < 2) return out
  const near = out.slice(0, 4)
  const rank = (e: Exercise) => today.get(setupOf(e)) ?? 0
  const sortedNear = [...near].sort((a, b) => rank(b) - rank(a))
  return [...sortedNear, ...out.slice(4)]
}

export function generatePlan(profile: Profile, catalog: Map<string, Exercise>, opts: GenerateOptions = {}): Plan {
  const block = opts.block ?? 1
  const count = exerciseCount(profile.minutesPerSession)
  const dose = DOSES[profile.goal]
  const older = age(profile) >= 50
  const week = new Set<string>()
  const days: PlanDay[] = templatesFor(profile.daysPerWeek).map(({ t, variant }) => {
    const used = new Set<string>()
    /** setups used today and how often (barbell, dumbbell, ...) */
    const setups = new Map<string, number>()
    const exercises: PlanExercise[] = []
    let slots = t.slots.slice(0, count)
    if (profile.goal === 'fatloss' && count >= 4 && !slots.includes('conditioning')) slots = [...slots.slice(0, count - 1), 'conditioning']

    slots.forEach((slot, slotIdx) => {
      const isMain = slotIdx < 2
      const patterns: Pattern[] = [slot, ...(FALLBACK[slot] ?? [])]
      let chosen: Exercise | undefined
      let chosenPattern: Pattern = slot
      for (const p of patterns) {
        let list = candidates(p, profile, catalog, opts.history).filter((e) => !used.has(e.id))
        // accessories: something not already in this week's plan, if there is a choice
        if (!isMain) {
          const fresh = list.filter((e) => !week.has(e.id))
          if (fresh.length) list = fresh
        }
        if (list.length === 0) continue
        list = preferSetup(list, setups, isMain)
        const hasWeighted = list.some((e) => e.load === 'weight')
        if (!hasWeighted) {
          chosen = (variant === 0 ? pickBodyweightStart(p, profile, list) : undefined) ?? list[(variant + (isMain ? 0 : block - 1)) % list.length]
        } else if (isMain) {
          // main lifts stay the same across blocks: consistency
          chosen = list[variant % list.length]
        } else {
          // accessories rotate every block: new stimulus
          chosen = list[(variant + block - 1) % list.length]
        }
        chosenPattern = p
        break
      }
      if (!chosen) return
      used.add(chosen.id)
      week.add(chosen.id)
      setups.set(setupOf(chosen), (setups.get(setupOf(chosen)) ?? 0) + 1)
      const d = isMain ? dose.main : dose.acc
      let sets = d.sets
      if (profile.experience === 'beginner' && !isMain) sets = Math.max(2, sets - 1)
      if (profile.experience === 'advanced' && isMain) sets += 1
      let { repMin, repMax } = d
      if (chosen.load === 'bodyweight') {
        repMin = Math.max(repMin, 6)
        repMax = Math.max(repMax, repMin + 4)
      }
      const pe: PlanExercise = {
        exerciseId: chosen.id,
        sets,
        repMin,
        repMax,
        restSec: d.rest + (older ? 30 : 0),
        pattern: chosenPattern,
      }
      if (chosen.load === 'weight') {
        const rm = opts.history?.get(chosen.id)
        pe.weightKg = rm ? weightFromMax(rm, repMax, chosen) : startingWeight(chosen, chosenPattern, profile)
        if (pe.weightKg && chosen.requires.includes('dumbbell') && profile.maxDumbbellKg && !profile.equipment.includes('machine')) pe.weightKg = Math.min(pe.weightKg, profile.maxDumbbellKg)
      }
      if (chosen.load === 'time') {
        pe.seconds = { beginner: 20, intermediate: 30, advanced: 45 }[profile.experience]
        pe.repMin = 1
        pe.repMax = 1
      }
      exercises.push(pe)
    })
    return { id: uid(), name: t.name, focus: t.focus, exercises }
  })

  return {
    basis: planBasis(profile),
    id: uid(),
    createdAt: opts.now ?? Date.now(),
    split: chooseSplit(profile.daysPerWeek),
    block,
    week: 1,
    blockLength: blockLengthFor(profile),
    days: balanceVolume(dedupeAccessories(days, profile, catalog, opts.history), profile),
    nextDay: 0,
    active: 1,
  }
}

/**
 * Start a new training block: core lifts stay, accessories rotate.
 * Weights of exercises that stay are carried over.
 */
export function nextBlock(old: Plan, profile: Profile, catalog: Map<string, Exercise>, history?: Map<string, number>): Plan {
  const fresh = generatePlan(profile, catalog, { block: old.block + 1, history })
  const weights = new Map<string, PlanExercise>()
  old.days.forEach((d) => d.exercises.forEach((e) => weights.set(e.exerciseId, e)))
  fresh.days.forEach((d, di) =>
    d.exercises.forEach((e, i) => {
      // Main lifts (first two slots) are kept 1:1, including ladder progress (e.g. Push-up → Decline).
      const oldMain = old.days[di]?.exercises[i]
      if (i < 2 && oldMain && oldMain.pattern === e.pattern) {
        d.exercises[i] = { ...oldMain }
        return
      }
      const prev = weights.get(e.exerciseId)
      if (prev) d.exercises[i] = { ...e, weightKg: prev.weightKg, repMin: prev.repMin, repMax: prev.repMax, seconds: prev.seconds ?? e.seconds }
    }),
  )
  return { ...fresh, id: old.id, createdAt: old.createdAt }
}

export function isDeloadWeek(plan: Plan): boolean {
  return plan.week >= plan.blockLength
}
