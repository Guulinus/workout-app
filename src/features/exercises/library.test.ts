import { describe, expect, it } from 'vitest'
import type { Exercise, Session } from '@/lib/types'
import { exerciseUsage, splitByUsage } from './LibraryScreen'

const ex = (id: string) => ({ id, title: id }) as Exercise
const day = 86400000
const session = (at: number, ids: string[], done = true): Session =>
  ({ id: String(at), startedAt: at, exercises: ids.map((id) => ({ exerciseId: id, target: { exerciseId: id, sets: 1, repMin: 5, repMax: 5, restSec: 60 }, sets: [{ reps: 5, done }] })) }) as Session

describe('exercise picker order', () => {
  const sessions = [
    session(1 * day, ['squat', 'bench']),
    session(2 * day, ['squat', 'bench']),
    session(3 * day, ['squat', 'row']),
    session(4 * day, ['curl']),
    session(5 * day, ['dips'], false), // started but nothing done: does not count
  ]
  const usage = exerciseUsage(sessions)
  const list = ['bench', 'curl', 'dips', 'fly', 'row', 'squat'].map(ex)

  it('counts sessions and remembers the last time', () => {
    expect(usage.get('squat')).toEqual({ count: 3, last: 3 * day })
    expect(usage.has('dips')).toBe(false)
  })
  it('puts recent first, then most done, then the rest once each', () => {
    const s = splitByUsage(list, usage, 2)
    expect(s.recent.map((e) => e.id)).toEqual(['curl', 'squat'])
    expect(s.frequent.map((e) => e.id)).toEqual(['bench'])
    expect(s.rest.map((e) => e.id)).toEqual(['dips', 'fly', 'row'])
  })
  it('keeps the filtered list: no exercise appears that the filters removed', () => {
    const s = splitByUsage(list.filter((e) => e.id !== 'curl'), usage, 2)
    expect([...s.recent, ...s.frequent, ...s.rest].map((e) => e.id)).not.toContain('curl')
  })
})
