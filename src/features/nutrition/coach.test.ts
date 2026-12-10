import { describe, expect, it } from 'vitest'
import type { Profile } from '@/lib/types'
import { tdee } from '@/lib/tdee'
import { coach, weightSlope } from './coach'

const me: Profile = { id: 'me', name: 'T', sex: 'male', birthYear: new Date().getFullYear() - 30, heightCm: 180, weightKg: 80, goal: 'fitness', experience: 'intermediate', activity: 'moderate', daysPerWeek: 3, minutesPerSession: 45, equipment: ['bodyweight'], limitations: [], createdAt: 0 }
const day = (i: number) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10)

describe('adaptive nutrition coach', () => {
  it('uses the formula until there is enough data', () => {
    const r = coach(me, new Map([[day(1), 2500]]), [], day(28))
    expect(r.source).toBe('formula')
    expect(r.expenditure).toBe(tdee(me))
  })
  it('learns a higher expenditure when you eat a lot and do not gain', () => {
    const intake = new Map(Array.from({ length: 27 }, (_, i) => [day(i), 3200] as [string, number]))
    const weights = Array.from({ length: 10 }, (_, i) => ({ date: day(i * 3), kg: 80 }))
    const r = coach(me, intake, weights, day(28))
    expect(r.source).toBe('data')
    expect(r.expenditure).toBeGreaterThan(tdee(me))
    expect(r.expenditure).toBeLessThanOrEqual(Math.round(tdee(me) * 1.35 / 10) * 10)
  })
  it('subtracts weight gain: 0.5 kg per week on 3000 kcal means about 2450 kcal used', () => {
    const intake = new Map(Array.from({ length: 27 }, (_, i) => [day(i), 3000] as [string, number]))
    const weights = Array.from({ length: 10 }, (_, i) => ({ date: day(i * 3), kg: 80 + (i * 3 * 0.5) / 7 }))
    const r = coach({ ...me, activity: 'light' }, intake, weights, day(28))
    expect(Math.abs(r.trendPerWeek! - 0.5)).toBeLessThan(0.02)
    expect(Math.abs(r.expenditure - 2450)).toBeLessThan(60)
  })
  it('ignores days that look incomplete', () => {
    const intake = new Map(Array.from({ length: 27 }, (_, i) => [day(i), i % 2 ? 300 : 2600] as [string, number]))
    expect(coach(me, intake, [{ date: day(0), kg: 80 }, { date: day(14), kg: 80 }, { date: day(27), kg: 80 }], day(28)).loggedDays).toBe(14)
  })
  it('needs weigh-ins spread over at least nine days for a trend', () => {
    expect(weightSlope([{ date: day(0), kg: 80 }, { date: day(2), kg: 81 }, { date: day(4), kg: 82 }])).toBeUndefined()
    expect(weightSlope([{ date: day(0), kg: 80 }, { date: day(7), kg: 81 }, { date: day(14), kg: 82 }])).toBeCloseTo(1 / 7, 3)
  })
  it('ignores a weigh-in far away from the others', () => {
    const intake = new Map(Array.from({ length: 27 }, (_, i) => [day(i), 2600] as [string, number]))
    const weights = [{ date: day(1), kg: 60.5 }, ...Array.from({ length: 8 }, (_, i) => ({ date: day(3 + i * 3), kg: 80 }))]
    expect(coach(me, intake, weights, day(28)).trendPerWeek).toBeCloseTo(0, 2)
  })
})
