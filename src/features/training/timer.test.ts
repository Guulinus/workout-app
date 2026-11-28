import { describe, expect, it } from 'vitest'
import { buildIcs } from './calendar'
import { phaseAt } from './TimerScreen'

describe('interval timer', () => {
  const tabata = { work: 20, rest: 10, rounds: 8 }
  it('walks through work and rest phases', () => {
    expect(phaseAt(tabata, 0)).toEqual({ phase: 'work', round: 1, left: 20 })
    expect(phaseAt(tabata, 19)).toEqual({ phase: 'work', round: 1, left: 1 })
    expect(phaseAt(tabata, 20)).toEqual({ phase: 'rest', round: 1, left: 10 })
    expect(phaseAt(tabata, 30)).toEqual({ phase: 'work', round: 2, left: 20 })
  })
  it('ends after the last work phase (no trailing rest)', () => {
    expect(phaseAt(tabata, 7 * 30 + 19).phase).toBe('work')
    expect(phaseAt(tabata, 7 * 30 + 20).phase).toBe('done')
  })
})

describe('calendar export', () => {
  it('creates weekly events with a reminder', () => {
    const ics = buildIcs({ weekdays: [0, 3], hour: 18, minute: 30, durationMin: 45, reminderMin: 30, from: new Date(2026, 10, 28) })
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO')
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=TH')
    expect(ics).toContain('DTSTART:20261130T183000') // next Monday
    expect(ics).toContain('DTEND:20261130T191500')
    expect(ics).toContain('TRIGGER:-PT30M')
  })
})
