import { describe, expect, it } from 'vitest'
import type { Session } from '@/lib/types'
import { dayTargets } from '@/features/nutrition/nutrients'
import { CHALLENGES, challengeProgress, type ChallengeData } from './challenges'

const at = (d: string, h = 18) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).getTime()
const session = (d: string, id: string, reps: number[], kg?: number): Session => ({
  id: d + id, dayName: 'A', startedAt: at(d), endedAt: at(d) + 1800000,
  exercises: [{ exerciseId: id, target: { exerciseId: id, sets: 3, repMin: 8, repMax: 12, restSec: 60 }, sets: reps.map((r) => ({ reps: r, weightKg: kg, done: true })) }],
})
const data = (sessions: Session[], extra: Partial<ChallengeData> = {}): ChallengeData => ({
  sessions, food: [], water: [], proteinGoal: 150, waterGoal: 2500,
  kindOf: (id) => (id === 'Pushups' ? 'pushups' : id === 'Bodyweight_Squat' ? 'squats' : undefined), ...extra,
})
const def = (id: string) => CHALLENGES.find((c) => c.id === id)!

describe('challenges', () => {
  it('sums push-ups inside the window only', () => {
    const s = [session('2026-10-30', 'Pushups', [50]), session('2026-11-02', 'Pushups', [30, 30]), session('2026-11-05', 'Bodyweight_Squat', [20])]
    const p = challengeProgress(def('push1000'), '2026-11-01', data(s), at('2026-11-10', 12))
    expect(p.value).toBe(60)
    expect(p.day).toBe(10)
    expect(p.daysLeft).toBe(21)
    expect(p.pace).toBe(334)
    expect(p.today).toBe(274)
    expect(p.failed).toBe(false)
  })
  it('counts days with at least 20 push-ups', () => {
    const s = [session('2026-11-01', 'Pushups', [10, 12]), session('2026-11-02', 'Pushups', [15]), session('2026-11-03', 'Pushups', [25])]
    expect(challengeProgress(def('pushDays'), '2026-11-01', data(s), at('2026-11-04')).value).toBe(2)
  })
  it('fails a streak challenge after a missed day, but not for today', () => {
    const water = [{ date: '2026-11-01', ml: 3000 }, { date: '2026-11-02', ml: 2600 }]
    const ok = challengeProgress(def('water14'), '2026-11-01', data([], { water }), at('2026-11-03', 9))
    expect(ok).toMatchObject({ value: 2, failed: false })
    const missed = challengeProgress(def('water14'), '2026-11-01', data([], { water }), at('2026-11-04', 9))
    expect(missed.failed).toBe(true)
  })
  it('is done when the goal is reached', () => {
    const s = Array.from({ length: 12 }, (_, i) => session(`2026-11-${String(i + 1).padStart(2, '0')}`, 'Bodyweight_Squat', [10]))
    expect(challengeProgress(def('workouts12'), '2026-11-01', data(s), at('2026-11-20')).done).toBe(true)
  })
})

describe('training and rest day targets', () => {
  const base = { kcal: 2400, protein: 150, carbs: 280, fat: 75 }
  it('adds carbs on training days and removes them on rest days', () => {
    const t = dayTargets(base, 'training', 10)
    const r = dayTargets(base, 'rest', 10)
    expect(t).toMatchObject({ protein: 150, fat: 75, carbs: 340, kcal: 2640 })
    expect(r).toMatchObject({ protein: 150, fat: 75, carbs: 220, kcal: 2160 })
  })
  it('never cuts carbs below half', () => {
    expect(dayTargets({ ...base, carbs: 60 }, 'rest', 25).carbs).toBe(30)
  })
})
