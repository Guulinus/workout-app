import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildCatalog } from '@/lib/exercises'
import type { RawExercise, Session } from '@/lib/types'
import { computeRanks, scoreFrom, setScore, tierOf } from './ranks'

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
    const r = computeRanks([session], catalog, me)
    expect(tierOf(r.groups.find((g) => g.group === 'chest')!.score).name).toBe('Gold') // 30 push-ups = Gold threshold
    expect(r.overall).toBeCloseTo(r.groups.find((g) => g.group === 'chest')!.score / 6, 5)
  })
})
