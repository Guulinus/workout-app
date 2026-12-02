import { describe, expect, it } from 'vitest'
import { addDays, dayProgress, isDue, perfectDays, rate, setDone, streak, weekday, type Habit, type HabitLog } from './habits'

const daily: Habit = { id: 'a', title: 'Lesen', emoji: '📖', created: '2026-11-01' }
// 2026-11-30 is a Monday
const monWedFri: Habit = { id: 'b', title: 'Training', emoji: '💪', days: [0, 2, 4], created: '2026-11-01' }

describe('habits', () => {
  it('knows weekdays and due days', () => {
    expect(weekday('2026-11-30')).toBe(0)
    expect(weekday('2026-12-06')).toBe(6)
    expect(isDue(monWedFri, '2026-11-30')).toBe(true)
    expect(isDue(monWedFri, '2026-12-01')).toBe(false)
    expect(isDue(daily, '2026-10-31')).toBe(false)
    expect(addDays('2026-11-30', 2)).toBe('2026-12-02')
  })

  it('counts streaks and keeps an open today', () => {
    let log: HabitLog = {}
    for (const d of ['2026-11-28', '2026-11-29', '2026-11-30']) log = setDone(log, d, 'a', true)
    expect(streak(daily, log, '2026-11-30')).toBe(3)
    // today still open: the streak from yesterday stays
    expect(streak(daily, log, '2026-12-01')).toBe(3)
    // a missed day breaks it
    expect(streak(daily, log, '2026-12-02')).toBe(0)
  })

  it('skips days the habit is not due', () => {
    let log: HabitLog = {}
    for (const d of ['2026-11-25', '2026-11-27', '2026-11-30']) log = setDone(log, d, 'b', true) // Wed, Fri, Mon
    expect(streak(monWedFri, log, '2026-12-01')).toBe(3)
    expect(rate(monWedFri, log, '2026-12-01', 7)).toBe(1)
  })

  it('toggles and summarises a day', () => {
    let log = setDone(undefined, '2026-11-30', 'a', true)
    log = setDone(log, '2026-11-30', 'b', true)
    expect(dayProgress([daily, monWedFri], log, '2026-11-30')).toEqual({ due: 2, done: 2 })
    expect(perfectDays([daily, monWedFri], log)).toBe(1)
    log = setDone(log, '2026-11-30', 'a', false)
    expect(dayProgress([daily, monWedFri], log, '2026-11-30')).toEqual({ due: 2, done: 1 })
    expect(setDone(log, '2026-11-30', 'b', false)['2026-11-30']).toBeUndefined()
  })
})
