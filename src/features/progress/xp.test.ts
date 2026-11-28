import { describe, expect, it } from 'vitest'
import type { Session } from '@/lib/types'
import { levelFromXp, totalXp, xpForSession, xpToNext } from './xp'

const s = (id: string, t: number, reps: number[], kg?: number, camera = false): Session => ({
  id, dayName: 'A', startedAt: t, endedAt: t + 1,
  exercises: [{ exerciseId: 'Dumbbell_Bench_Press', target: { exerciseId: 'Dumbbell_Bench_Press', sets: 3, repMin: 8, repMax: 12, restSec: 60 }, sets: reps.map((r) => ({ reps: r, weightKg: kg, done: true, camera })) }],
})

describe('xp and levels', () => {
  it('pays for workout, sets, volume, records and camera proof', () => {
    const a = s('a', 1, [10, 10, 10], 20)
    expect(xpForSession(a, []).total).toBe(50 + 30 + 6) // 600 kg → 6, no record on first time
    const b = s('b', 2, [12, 12, 12], 22, true)
    const x = xpForSession(b, [a])
    expect(x.parts.map((p) => p.label)).toContain('1 Rekord')
    expect(x.total).toBe(50 + 30 + 7 + 40 + 15)
    expect(totalXp([b, a])).toBe(86 + x.total)
  })
  it('levels up with growing steps', () => {
    expect(levelFromXp(0)).toEqual({ level: 1, into: 0, need: 150 })
    expect(levelFromXp(150)).toEqual({ level: 2, into: 0, need: xpToNext(2) })
    expect(levelFromXp(150 + 225 + 10).level).toBe(3)
  })
})
