import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildCatalog } from '@/lib/exercises'
import type { RawExercise, Session } from '@/lib/types'
import { bestWeekStreak, computeBadges, muscleLoad, newRecords, personalRecords, weekSummary } from './stats'

const catalog = buildCatalog(JSON.parse(readFileSync('public/data/exercises.json', 'utf8')) as RawExercise[])

const day = (d: string, h = 18) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).getTime()
function session(date: string, sets: { id: string; reps: number; kg?: number; camera?: boolean }[], h = 18): Session {
  const ex = new Map<string, Session['exercises'][number]>()
  for (const s of sets) {
    const e = ex.get(s.id) ?? { exerciseId: s.id, target: { exerciseId: s.id, sets: 3, repMin: 8, repMax: 12, restSec: 60 }, sets: [] }
    e.sets.push({ reps: s.reps, weightKg: s.kg, done: true, camera: s.camera })
    ex.set(s.id, e)
  }
  return { id: date + h, dayName: 'A', startedAt: day(date, h), endedAt: day(date, h) + 45 * 60000, exercises: [...ex.values()] }
}

describe('records', () => {
  const s1 = session('2026-11-02', [{ id: 'Dumbbell_Bench_Press', reps: 10, kg: 20 }, { id: 'Pushups', reps: 12 }])
  const s2 = session('2026-11-05', [{ id: 'Dumbbell_Bench_Press', reps: 8, kg: 24 }, { id: 'Pushups', reps: 10 }])
  it('finds the best estimated 1RM and max reps', () => {
    const r = personalRecords([s1, s2])
    expect(r.get('Dumbbell_Bench_Press')!.e1rm).toMatchObject({ weight: 24, reps: 8, value: 30.4 })
    expect(r.get('Pushups')!.maxReps!.value).toBe(12)
  })
  it('reports only real improvements, not first attempts', () => {
    expect(newRecords(s1, [])).toEqual([])
    const n = newRecords(s2, [s1])
    expect(n.map((x) => x.exerciseId)).toEqual(['Dumbbell_Bench_Press'])
  })
})

describe('muscle load', () => {
  it('counts primary sets fully and secondary half', () => {
    const s = session('2026-11-02', [{ id: 'Pushups', reps: 10 }, { id: 'Pushups', reps: 10 }])
    const load = muscleLoad([s], catalog, 0)
    expect(load.chest).toBe(2)
    expect(load.triceps).toBe(1)
  })
})

describe('streaks and badges', () => {
  const sessions = [
    session('2026-11-02', [{ id: 'Pushups', reps: 50, camera: true }], 6),
    session('2026-11-04', [{ id: 'Pushups', reps: 60, camera: true }]),
    session('2026-11-10', [{ id: 'Pushups', reps: 20 }]),
    session('2026-11-12', [{ id: 'Pushups', reps: 20 }]),
    session('2026-11-24', [{ id: 'Pushups', reps: 20 }]),
  ]
  it('counts consecutive weeks reaching the goal', () => {
    expect(bestWeekStreak(sessions, 2)).toBe(2)
    expect(bestWeekStreak(sessions, 1)).toBe(2)
  })
  it('unlocks badges', () => {
    const b = computeBadges({ sessions, catalog, food: [], water: [], waterGoal: 2500, proteinGoal: 150, daysPerWeek: 2 })
    const get = (id: string) => b.find((x) => x.id === id)!
    expect(get('first').unlocked).toBe(true)
    expect(get('s2').unlocked).toBe(true)
    expect(get('s4').progress).toBe(0.5)
    expect(get('push100').unlocked).toBe(true)
    expect(get('early').unlocked).toBe(true)
    expect(get('pr1').unlocked).toBe(true) // 60 > 50 push-ups
  })
  it('summarises a week', () => {
    const w = weekSummary(sessions, [{ id: 'f', date: '2026-11-03', meal: 'lunch', foodId: 'x', name: 'x', grams: 100, kcal: 2000, protein: 120, carbs: 0, fat: 0, createdAt: 0 }], day('2026-11-02', 0), day('2026-11-09', 0))
    expect(w).toMatchObject({ workouts: 2, avgKcal: 2000, avgProtein: 120, loggedDays: 1 })
  })
})

import { recordCounts } from './stats'
describe('record counting in one pass', () => {
  it('matches the slow per-session version', () => {
    const list = [
      session('2026-11-02', [{ id: 'Dumbbell_Bench_Press', reps: 10, kg: 20 }, { id: 'Pushups', reps: 12 }]),
      session('2026-11-05', [{ id: 'Dumbbell_Bench_Press', reps: 8, kg: 24 }, { id: 'Pushups', reps: 10 }]),
      session('2026-11-08', [{ id: 'Dumbbell_Bench_Press', reps: 8, kg: 22 }, { id: 'Pushups', reps: 15 }]),
      session('2026-11-11', [{ id: 'Dumbbell_Bench_Press', reps: 9, kg: 24 }, { id: 'Pushups', reps: 15 }]),
    ]
    const fast = recordCounts(list)
    list.forEach((s, i) => expect(fast.get(s.id), s.id).toBe(newRecords(s, list.slice(0, i)).length))
  })
  it('stays fast with a long history', () => {
    const many = Array.from({ length: 400 }, (_, i) => session(`2026-0${1 + (i % 9)}-${String(1 + (i % 27)).padStart(2, '0')}`, [{ id: 'Dumbbell_Bench_Press', reps: 8 + (i % 5), kg: 20 + (i % 7) }, { id: 'Pushups', reps: 10 + (i % 9) }], 6 + (i % 14)))
    const t = performance.now()
    recordCounts(many)
    expect(performance.now() - t).toBeLessThan(200)
  })
})
