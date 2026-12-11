import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildCatalog } from '@/lib/exercises'
import type { Profile, RawExercise, SetLog } from '@/lib/types'
import { exerciseCount, generatePlan, nextBlock } from './generator'
import { adjustForDay, advancePlan, progressExercise } from './progression'
import { macroTargets } from '@/lib/tdee'

const raw = JSON.parse(readFileSync('public/data/exercises.json', 'utf8')) as RawExercise[]
const catalog = buildCatalog(raw)

const base: Profile = {
  id: 'me',
  name: 'Test',
  sex: 'male',
  birthYear: new Date().getFullYear() - 25,
  heightCm: 180,
  weightKg: 78,
  goal: 'muscle',
  experience: 'intermediate',
  activity: 'moderate',
  daysPerWeek: 3,
  minutesPerSession: 45,
  equipment: ['bodyweight'],
  limitations: [],
  createdAt: 0,
}

const ids = (p: ReturnType<typeof generatePlan>) => p.days.flatMap((d) => d.exercises.map((e) => e.exerciseId))

describe('plan generator', () => {
  it('bodyweight-only plan uses only exercises without equipment', () => {
    const plan = generatePlan(base, catalog)
    expect(plan.days).toHaveLength(3)
    for (const id of ids(plan)) expect(catalog.get(id)!.requires).toEqual([])
    // intermediate starts on regular push-ups
    expect(ids(plan)).toContain('Pushups')
  })

  it('respects session length', () => {
    expect(exerciseCount(30)).toBe(3)
    expect(exerciseCount(60)).toBe(6)
    const plan = generatePlan({ ...base, minutesPerSession: 30 }, catalog)
    plan.days.forEach((d) => expect(d.exercises.length).toBeLessThanOrEqual(3))
  })

  it('uses dumbbells when available and never needs unowned gear', () => {
    const owned = ['bodyweight', 'dumbbell'] as Profile['equipment']
    const plan = generatePlan({ ...base, equipment: owned }, catalog)
    const all = ids(plan).map((id) => catalog.get(id)!)
    expect(all.some((e) => e.requires.includes('dumbbell'))).toBe(true)
    for (const e of all) for (const r of e.requires) expect(owned).toContain(r)
  })

  it('suggests sensible starting weights, capped by the heaviest dumbbell', () => {
    const p = { ...base, experience: 'beginner' as const, equipment: ['bodyweight', 'dumbbell'] as Profile['equipment'], maxDumbbellKg: 10 }
    const plan = generatePlan(p, catalog)
    const weighted = plan.days.flatMap((d) => d.exercises).filter((e) => catalog.get(e.exerciseId)!.load === 'weight')
    expect(weighted.length).toBeGreaterThan(0)
    for (const e of weighted) {
      expect(e.weightKg).toBeGreaterThan(0)
      expect(e.weightKg).toBeLessThanOrEqual(10)
    }
  })

  it('excludes exercises that conflict with limitations', () => {
    const plan = generatePlan({ ...base, limitations: ['knee', 'wrist'], equipment: ['bodyweight', 'dumbbell', 'barbell', 'bench'] }, catalog)
    for (const id of ids(plan)) {
      const e = catalog.get(id)!
      expect(e.avoid).not.toContain('knee')
      expect(e.avoid).not.toContain('wrist')
    }
  })

  it('chooses split by days', () => {
    expect(generatePlan({ ...base, daysPerWeek: 4 }, catalog).split).toBe('upperlower')
    expect(generatePlan({ ...base, daysPerWeek: 6 }, catalog).days).toHaveLength(6)
  })

  it('keeps main lifts across blocks but rotates accessories', () => {
    const p = { ...base, equipment: ['bodyweight', 'dumbbell', 'bench', 'bands', 'pullupbar'] as Profile['equipment'], minutesPerSession: 75 }
    const b1 = generatePlan(p, catalog)
    b1.days[0].exercises[0].weightKg = 30
    const b2 = nextBlock(b1, p, catalog)
    expect(b2.block).toBe(2)
    expect(b2.days[0].exercises[0]).toEqual(b1.days[0].exercises[0])
    const acc1 = b1.days.flatMap((d) => d.exercises.slice(2).map((e) => e.exerciseId))
    const acc2 = b2.days.flatMap((d) => d.exercises.slice(2).map((e) => e.exerciseId))
    expect(acc2).not.toEqual(acc1)
  })
})

describe('progression', () => {
  const db = catalog.get('Dumbbell_Bench_Press')!
  const target = { exerciseId: db.id, sets: 3, repMin: 8, repMax: 12, restSec: 90, weightKg: 20, pattern: 'push_h' as const }
  const sets = (reps: number[], kg = 20): SetLog[] => reps.map((r) => ({ reps: r, weightKg: kg, done: true }))

  it('adds weight when all sets hit the top of the range', () => {
    expect(progressExercise(target, db, sets([12, 12, 12])).next.weightKg).toBe(21)
    expect(progressExercise(target, db, sets([12, 12, 12]), 'easy').next.weightKg).toBe(22)
  })
  it('holds weight inside the range or when it felt too hard', () => {
    expect(progressExercise(target, db, sets([12, 10, 9])).next.weightKg).toBe(20)
    expect(progressExercise(target, db, sets([12, 12, 12]), 'hard').next.weightKg).toBe(20)
  })
  it('reduces weight when clearly failing and hard', () => {
    expect(progressExercise(target, db, sets([6, 5, 5]), 'hard').next.weightKg).toBe(18)
  })
  it('bodyweight with a vest: raises the extra weight instead of the variant', () => {
    const pull = catalog.get('Pullups')!
    const t = { ...target, exerciseId: pull.id, weightKg: 10, repMin: 6, repMax: 10 }
    const up = progressExercise(t, pull, sets([10, 10, 10], 10))
    expect(up.swapTo).toBeUndefined()
    expect(up.next.weightKg).toBe(12.5)
    expect(progressExercise(t, pull, sets([8, 7, 7], 10)).next.weightKg).toBe(10)
    expect(progressExercise(t, pull, sets([3, 3, 2], 10), 'hard').next.weightKg).toBe(7.5)
    // vest taken off: the plan forgets the extra weight
    expect(progressExercise(t, pull, sets([8, 8, 8], 0)).next.weightKg).toBeUndefined()
  })
  it('bodyweight: unlocks the harder ladder step', () => {
    const pu = catalog.get('Pushups')!
    const r = progressExercise({ ...target, exerciseId: pu.id, weightKg: undefined }, pu, sets([12, 12, 12], 0))
    expect(r.swapTo).toBe('Push-Ups_With_Feet_Elevated')
  })
  it('deload cuts volume', () => {
    expect(adjustForDay(target, { deload: true })).toMatchObject({ sets: 2, weightKg: 18 })
  })
  it('advances week after the last day and flags finished block', () => {
    const plan = generatePlan(base, catalog)
    let s = advancePlan(plan).plan
    s = advancePlan(s).plan
    const r = advancePlan(s)
    expect(r.plan.week).toBe(2)
    expect(r.plan.nextDay).toBe(0)
    expect(advancePlan({ ...plan, week: plan.blockLength, nextDay: 2 }).blockDone).toBe(true)
  })
})

describe('nutrition targets', () => {
  it('computes sensible macros', () => {
    const m = macroTargets(base)
    expect(m.kcal).toBeGreaterThan(2500)
    expect(m.kcal).toBeLessThan(3400)
    expect(m.protein).toBe(156)
    expect(m.protein * 4 + m.carbs * 4 + m.fat * 9).toBeGreaterThan(m.kcal - 20)
  })
})

import { balanceVolume, basisChanges, bestLifts, planBasis, volumeRange, weeklyVolume, weightFromMax } from './generator'
import { isPlateau, warmupSets } from './progression'

describe('smarter plans', () => {
  const gym = { ...base, equipment: ['bodyweight', 'dumbbell', 'barbell', 'bench', 'pullupbar', 'cable', 'machine'] as Profile['equipment'], minutesPerSession: 60 }
  it('gives every big muscle group enough weekly sets', () => {
    for (const days of [2, 3, 4, 5]) {
      const plan = generatePlan({ ...gym, daysPerWeek: days }, catalog)
      const v = weeklyVolume(plan)
      const { min, max } = volumeRange('muscle', 'intermediate')
      for (const g of ['chest', 'back', 'legs'] as const) {
        expect(v[g]).toBeGreaterThanOrEqual(days === 2 ? min - 4 : min - 1)
        expect(v[g]).toBeLessThanOrEqual(max)
      }
    }
  })
  it('never makes a session longer than the time you have', () => {
    const p = { ...gym, minutesPerSession: 45 }
    const plan = generatePlan(p, catalog)
    for (const d of plan.days) expect(d.exercises.reduce((a, e) => a + e.sets, 0)).toBeLessThanOrEqual(Math.max(9, Math.floor(45 / 2.7)))
    expect(balanceVolume(plan.days, p)).toHaveLength(plan.days.length)
  })
  it('starts with weights from your history', () => {
    const first = generatePlan(gym, catalog)
    const main = first.days[0].exercises[0]
    const ex = catalog.get(main.exerciseId)!
    if (ex.load !== 'weight') return
    const history = new Map([[main.exerciseId, 120]])
    const plan = generatePlan(gym, catalog, { history })
    expect(plan.days[0].exercises[0].weightKg).toBe(weightFromMax(120, main.repMax, ex))
    expect(weightFromMax(120, 10, ex)).toBeLessThan(120 / (1 + 10 / 30) + 0.01)
  })
  it('reads your best lifts from finished sessions', () => {
    const now = Date.now()
    const m = bestLifts([{ id: 'a', dayName: 'A', startedAt: now - 1000, endedAt: now, exercises: [{ exerciseId: 'X', target: { exerciseId: 'X', sets: 1, repMin: 5, repMax: 5, restSec: 60 }, sets: [{ reps: 5, weightKg: 100, done: true }, { reps: 5, weightKg: 200, done: false }] }] }], now)
    expect(m.get('X')).toBeCloseTo(116.7, 1)
  })
  it('notices when the profile no longer matches the plan', () => {
    const plan = generatePlan(gym, catalog)
    expect(basisChanges(plan, gym)).toEqual([])
    expect(basisChanges(plan, { ...gym, goal: 'strength', daysPerWeek: 4 })).toEqual(['Ziel', 'Tage pro Woche'])
    expect(planBasis(gym).equipment).toContain('barbell')
  })
  it('detects a plateau only when you keep trying the same weight', () => {
    const s = (kg: number, reps: number): SetLog[] => [{ reps, weightKg: kg, done: true }]
    expect(isPlateau([s(80, 6), s(80, 6), s(80, 5), s(80, 6)])).toBe(true)
    expect(isPlateau([s(80, 6), s(80, 7), s(80, 6), s(80, 6)])).toBe(false)
    expect(isPlateau([s(80, 6), s(72.5, 6), s(72.5, 7), s(75, 6)])).toBe(false)
    expect(isPlateau([s(80, 6), s(80, 6)])).toBe(false)
  })
  it('suggests rising warm-up sets below the work weight', () => {
    const w = warmupSets(100, true)
    expect(w[0]).toEqual({ reps: 10, kg: 20 })
    for (let i = 1; i < w.length; i++) expect(w[i].kg).toBeGreaterThan(w[i - 1].kg)
    expect(w.every((x) => x.kg < 100)).toBe(true)
    expect(warmupSets(20, true)).toEqual([])
  })
})

import { setupOf } from './generator'
describe('exercises that fit together', () => {
  const home = { ...base, experience: 'beginner' as const, daysPerWeek: 3, minutesPerSession: 45, equipment: ['bodyweight', 'barbell', 'dumbbell', 'bench'] as Profile['equipment'] }
  it('keeps one setup per day where it can (barbell day stays on the barbell)', () => {
    const plan = generatePlan(home, catalog)
    const a = plan.days[0].exercises.map((e) => setupOf(catalog.get(e.exerciseId)!))
    expect(a.filter((x) => x === a[0]).length).toBeGreaterThanOrEqual(a.length - 1)
  })
  it('no heavy deadlift or back squat as an extra exercise', () => {
    for (const d of generatePlan(home, catalog).days) {
      for (const e of d.exercises.slice(2)) expect(['Barbell_Deadlift', 'Barbell_Squat']).not.toContain(e.exerciseId)
    }
  })
  it('plans know which generator made them', () => {
    expect(generatePlan(home, catalog).basis?.v).toBe(2)
  })
})
