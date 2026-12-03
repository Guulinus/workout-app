import { describe, expect, it } from 'vitest'
import type { SessionExercise } from '@/lib/types'
import { afterSet, groupOf, linkNext, templateFrom, unlink } from './supersets'

const ex = (id: string, done: boolean[], group?: string): SessionExercise => ({
  exerciseId: id,
  target: { exerciseId: id, sets: done.length, repMin: 8, repMax: 12, restSec: 90 },
  sets: done.map((d) => ({ reps: 8, done: d })),
  group,
})

describe('supersets', () => {
  it('plain exercises: rest, then move on, null at the very end', () => {
    expect(afterSet([ex('a', [true, false]), ex('b', [false])], 0)).toEqual({ next: 0, rest: true })
    expect(afterSet([ex('a', [true, true]), ex('b', [false])], 0)).toEqual({ next: 1, rest: true })
    expect(afterSet([ex('a', [true]), ex('b', [true])], 1)).toBeNull()
  })

  it('alternates inside a superset and rests after each round', () => {
    // A1 done → straight to B1, no rest
    let l = [ex('a', [true, false], 's'), ex('b', [false, false], 's'), ex('c', [false])]
    expect(afterSet(l, 0)).toEqual({ next: 1, rest: false })
    // B1 done → round complete: rest, back to A
    l = [ex('a', [true, false], 's'), ex('b', [true, false], 's'), ex('c', [false])]
    expect(afterSet(l, 1)).toEqual({ next: 0, rest: true })
    // all done → on to the exercise after the superset
    l = [ex('a', [true, true], 's'), ex('b', [true, true], 's'), ex('c', [false])]
    expect(afterSet(l, 1)).toEqual({ next: 2, rest: true })
    // A has one set more: keeps going on A alone, with rest
    l = [ex('a', [true, true, false], 's'), ex('b', [true, true], 's')]
    expect(afterSet(l, 1)).toEqual({ next: 0, rest: true })
    expect(afterSet(l, 0)).toEqual({ next: 0, rest: true })
  })

  it('links, merges and splits', () => {
    let l = [ex('a', [false]), ex('b', [false]), ex('c', [false])]
    l = linkNext(l, 0)
    expect(groupOf(l, 1)).toEqual([0, 1])
    l = linkNext(l, 1)
    expect(groupOf(l, 0)).toEqual([0, 1, 2])
    l = unlink(l, 2)
    expect(l.every((e) => !e.group)).toBe(true)
    // a lone leftover group counts as no superset
    expect(groupOf([ex('a', [false], 'x'), ex('b', [false])], 0)).toEqual([0])
  })

  it('makes a template with the set count, supersets and notes', () => {
    const s = { id: '1', dayName: 'Push', startedAt: 0, exercises: [{ ...ex('a', [true, true, true, true], 'g'), myNote: 'Bank Stufe 3' }, ex('b', [true], 'g'), ex('c', [true], 'solo')] }
    const t = templateFrom(s, '  ')
    expect(t.name).toBe('Push')
    expect(t.exercises.map((e) => e.target.sets)).toEqual([4, 1, 1])
    expect(t.exercises.map((e) => e.group)).toEqual(['g', 'g', undefined])
    expect(t.exercises[0].myNote).toBe('Bank Stufe 3')
  })
})
