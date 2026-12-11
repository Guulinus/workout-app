import { describe, expect, it } from 'vitest'
import { carryForward } from './sets'

describe('finished set carries over to the open ones', () => {
  it('takes weight and reps', () => {
    expect(carryForward({ reps: 10, weightKg: 62.5, done: true }, { reps: 8, weightKg: 60, done: false })).toEqual({ reps: 10, weightKg: 62.5 })
  })
  it('takes a vest weight on a bodyweight exercise', () => {
    expect(carryForward({ reps: 8, weightKg: 10, done: true }, { reps: 8, done: false })).toEqual({ weightKg: 10 })
  })
  it('takes seconds for timed sets, not reps', () => {
    expect(carryForward({ reps: 1, seconds: 45, done: true }, { reps: 1, seconds: 30, done: false })).toEqual({ seconds: 45 })
  })
  it('changes nothing when they already match', () => {
    expect(carryForward({ reps: 8, weightKg: 20, done: true }, { reps: 8, weightKg: 20, done: false })).toBeUndefined()
  })
})
