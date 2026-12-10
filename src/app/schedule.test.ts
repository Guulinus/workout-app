import { describe, expect, it } from 'vitest'
import { buildSchedule, defaultPrefs, weekStreak, type ScheduleInput } from './schedule'

// Wednesday 3 Dec 2025, 09:00 local time
const now = new Date(2025, 11, 3, 9, 0)
const DAY = 86_400_000
const session = (d: Date) => ({ startedAt: d.getTime(), endedAt: d.getTime() + 3600_000, exercises: [{ exerciseId: 'x', target: { exerciseId: 'x', sets: 1, repMin: 5, repMax: 5, restSec: 60 }, sets: [{ reps: 10, weightKg: 50, done: true }] }] })
const base = (over: Partial<ScheduleInput> = {}): ScheduleInput => ({
  now,
  prefs: { ...defaultPrefs(3), on: true },
  sessions: [],
  goalDays: 3,
  planDays: [{ name: 'Ganzkörper A', exercises: 6, minutes: 45 }, { name: 'Ganzkörper B', exercises: 6, minutes: 45 }],
  fading: [],
  foodDays: [],
  ...over,
})

describe('reminder schedule', () => {
  it('reminds on your training days at your time, with the right plan day', () => {
    const items = buildSchedule(base()).filter((i) => i.tag.startsWith('training'))
    // Mo, Mi, Fr at 18:00: today (Wed) first
    expect(new Date(items[0].at)).toEqual(new Date(2025, 11, 3, 18, 0))
    expect(items[0].title).toBe('Heute: Ganzkörper A')
    expect(items[1].title).toBe('Heute: Ganzkörper B')
    expect(items.every((i) => [1, 3, 5].includes(new Date(i.at).getDay()))).toBe(true)
  })
  it('skips today when you already trained', () => {
    const items = buildSchedule(base({ sessions: [session(new Date(2025, 11, 3, 7))] })).filter((i) => i.tag.startsWith('training'))
    expect(new Date(items[0].at).getDate()).toBe(5)
  })
  it('warns on Saturday when the streak is at risk', () => {
    const prev = [1, 2, 3].map((d) => session(new Date(2025, 10, 24 + d, 8)))
    const items = buildSchedule(base({ sessions: prev }))
    const s = items.find((i) => i.tag === 'streak')!
    expect(new Date(s.at)).toEqual(new Date(2025, 11, 6, 10, 0))
    expect(s.body).toContain('Noch 3 Trainings')
    expect(weekStreak(prev, 3, now)).toEqual({ streak: 1, thisWeek: 0 })
  })
  it('warns two days before a rank sinks', () => {
    const items = buildSchedule(base({ fading: [{ name: 'Brust', label: 'Silber II', fadesAt: now.getTime() + 5 * DAY }] }))
    expect(items.find((i) => i.tag === 'rank-Brust')).toBeTruthy()
  })
  it('only reminds about food when you use the diary', () => {
    expect(buildSchedule(base()).some((i) => i.tag.startsWith('food'))).toBe(false)
    const items = buildSchedule(base({ foodDays: ['2025-12-01', '2025-12-02', '2025-12-03'] }))
    const food = items.filter((i) => i.tag.startsWith('food'))
    // today already has entries, so it starts tomorrow
    expect(new Date(food[0].at).getDate()).toBe(4)
  })
  it('never schedules in the past and stays sorted', () => {
    const items = buildSchedule(base({ prefs: { ...defaultPrefs(3), on: true, water: true }, foodDays: ['2025-12-01', '2025-12-02', '2025-12-02'] }))
    expect(items.every((i) => i.at > now.getTime())).toBe(true)
    expect([...items].sort((a, b) => a.at - b.at)).toEqual(items)
  })
})
