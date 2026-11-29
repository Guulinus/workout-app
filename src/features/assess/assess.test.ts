import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildCatalog } from '@/lib/exercises'
import { setScore } from '@/features/progress/ranks'
import type { Plan, RawExercise } from '@/lib/types'
import { STATIONS, adaptPlan, focusFrom, levelTarget, skillTips, stationScore, stationsFor, summarize } from './strengthTest'

const catalog = buildCatalog(JSON.parse(readFileSync('public/data/exercises.json', 'utf8')) as RawExercise[])
const me = { weightKg: 75, sex: 'male' as const }

describe('strength test ladders', () => {
  it('use real exercises with matching units', () => {
    for (const st of [...Object.values(STATIONS), ...stationsFor([])]) {
      for (const l of st.levels) {
        const ex = catalog.get(l.ex)
        expect(ex, `${st.id} ${l.ex}`).toBeDefined()
        expect(!!l.seconds, `${st.id} ${l.ex} unit`).toBe(ex!.load === 'time')
      }
    }
  })
  it('get harder with every level: a harder variation or more of the same', () => {
    // relative difficulty of a variation = what one rep is worth in the rank system
    const unit = (ex: string) => setScore(catalog.get(ex)!, 10, undefined, me) ?? 0
    for (const st of Object.values(STATIONS)) {
      for (let i = 1; i < st.levels.length; i++) {
        const a = st.levels[i - 1]
        const b = st.levels[i]
        if (a.ex === b.ex) expect(levelTarget(b), `${st.id} ${i}`).toBeGreaterThan(levelTarget(a))
        else if (unit(a.ex) && unit(b.ex)) expect(unit(b.ex), `${st.id} ${a.ex} -> ${b.ex}`).toBeGreaterThanOrEqual(unit(a.ex))
      }
    }
  })
  it('without a pull-up bar the pull station uses rows', () => {
    expect(stationsFor(['bodyweight']).find((s) => s.id === 'pull')!.levels.every((l) => !l.ex.includes('Pullup'))).toBe(true)
  })
})

describe('results', () => {
  const st = stationsFor(['pullupbar'])
  it('scores passed levels plus partial credit', () => {
    expect(stationScore({ station: 'push', passed: 3, value: 10, levels: 8 }, STATIONS.push)).toBe(Math.round(((4 + 0.5) / 8) * 100))
    expect(stationScore({ station: 'push', passed: -1, value: 0, levels: 8 }, STATIONS.push)).toBe(0)
    expect(levelTarget(STATIONS.core.levels[0])).toBe(30)
  })
  it('finds clearly weaker areas as focus', () => {
    const results = [
      { station: 'push' as const, passed: 5, value: 0, levels: 8 },
      { station: 'pull' as const, passed: 0, value: 0, levels: 8 },
      { station: 'legs' as const, passed: 4, value: 0, levels: 7 },
      { station: 'shoulders' as const, passed: 3, value: 0, levels: 7 },
      { station: 'core' as const, passed: 3, value: 0, levels: 6 },
    ]
    expect(focusFrom(results, st)).toEqual(['pull'])
    expect(summarize(results, st, '2026-11-29').score).toBeGreaterThan(30)
    expect(skillTips(results)).toContain('pullup')
  })
  it('swaps bodyweight plan exercises to the tested level, keeps weighted ones', () => {
    const plan = {
      id: 'p', days: [{ id: 'a', name: 'A', focus: '', exercises: [
        { exerciseId: 'custom_knee_pushup', sets: 3, repMin: 8, repMax: 12, restSec: 60 },
        { exerciseId: 'Dumbbell_Bench_Press', sets: 3, repMin: 8, repMax: 12, restSec: 90, weightKg: 20 },
        { exerciseId: 'Band_Assisted_Pull-Up', sets: 3, repMin: 5, repMax: 8, restSec: 90 },
      ] }],
    } as unknown as Plan
    const { plan: next, changes } = adaptPlan(plan, [
      { station: 'push', passed: 4, value: 0, levels: 8 },
      { station: 'pull', passed: 4, value: 0, levels: 8 },
    ], st, catalog)
    expect(next.days[0].exercises.map((e) => e.exerciseId)).toEqual(['Pushups', 'Dumbbell_Bench_Press', 'Pullups'])
    expect(changes.length).toBe(2)
  })
})
