import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildCatalog } from '@/lib/exercises'
import type { RawExercise, Session } from '@/lib/types'
import { computeRanks, overallPath, requirement, scoreFrom, setScore, tierOf, type GroupRank } from './ranks'

const catalog = buildCatalog(JSON.parse(readFileSync('public/data/exercises.json', 'utf8')) as RawExercise[])
const me = { weightKg: 80, sex: 'male' as const }

describe('rank math', () => {
  it('maps values into tiers with progress', () => {
    const std = [1, 2, 3, 4, 5, 6, 7]
    expect(scoreFrom(0.5, std)).toBe(0.5)
    expect(scoreFrom(1, std)).toBe(1)
    expect(scoreFrom(2.5, std)).toBe(2.5)
    expect(scoreFrom(99, std)).toBe(7)
    expect(tierOf(2.5)).toMatchObject({ name: 'Bronze', progress: 0.5 })
    expect(tierOf(7).name).toBe('Elite')
  })
  it('scores a 5 × 100 kg barbell squat at 80 kg body weight as Gold', () => {
    // e1RM 100 × (1 + 5/30) = 116.7 → ratio 1.46 → between Gold-1 (1.35) and 1.6
    const s = setScore(catalog.get('Barbell_Squat')!, 5, 100, me)!
    expect(tierOf(s).name).toBe('Gold')
  })
  it('treats dumbbells per hand fairly', () => {
    const bar = setScore(catalog.get('Barbell_Bench_Press_-_Medium_Grip')!, 8, 70, me)!
    const db = setScore(catalog.get('Dumbbell_Bench_Press')!, 8, 27, me)!
    expect(Math.abs(bar - db)).toBeLessThan(0.6)
  })
  it('scores bodyweight progressions by difficulty', () => {
    const knee = setScore(catalog.get('custom_knee_pushup')!, 20, undefined, me)!
    const full = setScore(catalog.get('Pushups')!, 20, undefined, me)!
    const archer = setScore(catalog.get('custom_archer_pushup')!, 10, undefined, me)!
    expect(full).toBeGreaterThan(knee)
    expect(archer).toBe(full)
  })
  it('combines best sets per group and penalises untrained groups', () => {
    const session: Session = {
      id: 's', dayName: 'A', startedAt: 1, endedAt: 2,
      exercises: [{ exerciseId: 'Pushups', target: { exerciseId: 'Pushups', sets: 3, repMin: 8, repMax: 12, restSec: 60 }, sets: [{ reps: 30, done: true }, { reps: 10, done: true }] }],
    }
    const r = computeRanks([session], catalog, me, 2)
    expect(tierOf(r.groups.find((g) => g.group === 'chest')!.score).name).toBe('Gold') // 30 push-ups = Gold threshold
    expect(r.overall).toBeCloseTo(r.groups.find((g) => g.group === 'chest')!.score / 6, 5)
  })
})

import { nextStepScore, step, stepHint, valueFor } from './ranks'
describe('how to rank up', () => {
  it('valueFor inverts scoreFrom', () => {
    const std = [5, 12, 20, 30, 40, 55, 70]
    for (const s of [0.4, 1, 1.5, 2.33, 4.9, 6.5]) expect(scoreFrom(valueFor(s, std), std)).toBeCloseTo(s, 5)
  })
  it('names the next division', () => {
    expect(tierOf(nextStepScore(2.1) + 0.001).label).toBe('Bronze II')
    expect(tierOf(nextStepScore(0.4) + 0.001).label).toBe('Eisen I')
  })
  it('the hinted push-ups really reach the next step', () => {
    const g = { group: 'chest' as const, score: setScore(catalog.get('Pushups')!, 14, undefined, me)!, bestExercise: 'Pushups', detail: '14 Wdh.' }
    const h = stepHint(g, catalog, me)!
    const reps = parseInt(h.text)
    expect(reps).toBeGreaterThan(14)
    expect(step(setScore(catalog.get('Pushups')!, reps, undefined, me)!)).toBeGreaterThan(step(g.score))
    expect(step(setScore(catalog.get('Pushups')!, reps - 1, undefined, me)!)).toBe(step(g.score))
  })
  it('the hinted weight really reaches the next step', () => {
    const ex = catalog.get('Barbell_Squat')!
    const g = { group: 'legs' as const, score: setScore(ex, 5, 100, me)!, bestExercise: 'Barbell_Squat', detail: '5 × 100 kg' }
    const h = stepHint(g, catalog, me, 5)!
    const kg = parseFloat(h.text.split('× ')[1].replace("'", ''))
    expect(step(setScore(ex, 5, kg, me)!)).toBeGreaterThan(step(g.score))
  })
  it('suggests a starter exercise for untrained groups', () => {
    expect(stepHint({ group: 'back', score: 0 }, catalog, me)!.exerciseId).toBe('Inverted_Row')
  })
})

import { diffRanks, fade } from './ranks'
const DAY = 86_400_000
const pushSession = (reps: number, endedAt: number): Session => ({
  id: `p${reps}-${endedAt}`, dayName: 'A', startedAt: endedAt - 1, endedAt,
  exercises: [{ exerciseId: 'Pushups', target: { exerciseId: 'Pushups', sets: 1, repMin: 8, repMax: 12, restSec: 60 }, sets: [{ reps, done: true }] }],
})
describe('ranks follow your effort', () => {
  it('does not count sets you did not finish', () => {
    const s = pushSession(40, 10)
    s.exercises[0].sets[0].done = false
    expect(computeRanks([s], catalog, me, 10).groups.find((g) => g.group === 'chest')!.score).toBe(0)
  })
  it('light sets with many reps do not count as heavy ones', () => {
    const ex = catalog.get('Barbell_Squat')!
    expect(setScore(ex, 40, 40, me)!).toBeCloseTo(setScore(ex, 12, 40, me)!, 5)
    expect(setScore(ex, 40, 40, me)!).toBeLessThan(setScore(ex, 5, 100, me)!)
  })
  it('extra weight on a pull-up ranks higher than the same reps without', () => {
    const ex = catalog.get('Pullups')!
    expect(setScore(ex, 5, 20, me)!).toBeGreaterThan(setScore(ex, 5, undefined, me)!)
  })
  it('lifts fade after six weeks, at most one tier', () => {
    expect(fade(41 * DAY)).toBe(0)
    expect(fade((42 + 21) * DAY)).toBeCloseTo(1 / 3, 5)
    expect(fade(400 * DAY)).toBe(1)
  })
  it('an old best is beaten by what you lift now', () => {
    const now = 300 * DAY
    const old = pushSession(35, now - 200 * DAY)
    const recent = pushSession(30, now - DAY)
    const chest = computeRanks([old, recent], catalog, me, now).groups.find((g) => g.group === 'chest')!
    expect(chest.detail).toBe('30 Wdh.')
  })
  it('saves ranks and records ups and downs', () => {
    const now = 300 * DAY
    const first = diffRanks(undefined, computeRanks([pushSession(30, now)], catalog, me, now), now)!
    expect(first.changes).toHaveLength(0)
    expect(diffRanks(first.state, computeRanks([pushSession(30, now)], catalog, me, now), now)).toBeNull()
    const later = now + 120 * DAY
    const down = diffRanks(first.state, computeRanks([pushSession(30, now)], catalog, me, later), later)!
    const chest = down.changes.find((c) => c.what === 'chest')!
    expect(chest.to).toBeLessThan(chest.from)
    expect(down.state.history[0]).toMatchObject({ what: expect.any(String) })
    const back = diffRanks(down.state, computeRanks([pushSession(30, now), pushSession(30, later)], catalog, me, later), later)!
    expect(back.changes.find((c) => c.what === 'chest')!.to).toBe(chest.from)
  })
})

describe('what you need for the next rank', () => {
  it('names a set that really reaches the next step', () => {
    for (const id of ['Barbell_Squat', 'Dumbbell_Bench_Press', 'Pushups', 'Pullups']) {
      const ex = catalog.get(id)!
      for (const from of [0.4, 1.2, 2.5, 3.9, 5.1]) {
        const target = nextStepScore(from) + 1e-6
        const need = requirement(ex, target, me, 8)!
        const got = setScore(ex, need.reps, need.kg, me)!
        expect(step(got)).toBeGreaterThanOrEqual(step(target))
      }
    }
  })
  it('marks dumbbells as per hand', () => {
    expect(requirement(catalog.get('Dumbbell_Bench_Press')!, 3, me, 8)!.text).toContain('pro Hand')
  })
  it('lifts the weakest groups first for the next overall rank', () => {
    const groups: GroupRank[] = [
      { group: 'chest', score: 3.5 }, { group: 'shoulders', score: 3.4 }, { group: 'back', score: 3.2 },
      { group: 'legs', score: 1.1 }, { group: 'hips', score: 3.3 }, { group: 'arms', score: 3.6 },
    ]
    const path = overallPath(groups)
    expect(path[0].group).toBe('legs')
    const after = groups.map((g) => path.find((p) => p.group === g.group)?.to ?? g.score)
    const avg = after.reduce((a, b) => a + b + 1e-6, 0) / 6
    expect(step(avg)).toBeGreaterThan(step(groups.reduce((a, g) => a + g.score, 0) / 6))
  })
})

describe('weight vest on bodyweight exercises', () => {
  const cat = new Map(catalog)
  const pull = cat.get('Pullups')!
  const me = { weightKg: 80, sex: 'male' as const }
  it('scores higher with extra weight than without', () => {
    expect(setScore(pull, 8, 10, me)!).toBeGreaterThan(setScore(pull, 8, undefined, me)!)
    expect(setScore(pull, 8, 20, me)!).toBeGreaterThan(setScore(pull, 8, 10, me)!)
  })
  it('the vest alternative of a requirement reaches the same score', () => {
    for (const score of [3.2, 5.6, 6.8]) {
      const need = requirement(pull, score, me, 8)!
      expect(setScore(pull, need.reps, undefined, me)!).toBeGreaterThanOrEqual(score - 1e-9)
      if (need.vest) expect(setScore(pull, need.vest.reps, need.vest.kg, me)!).toBeGreaterThanOrEqual(score - 1e-9)
    }
  })
})
