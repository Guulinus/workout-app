import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SKILLS } from '@/data/skills'
import { buildCatalog } from '@/lib/exercises'
import type { RawExercise, Session } from '@/lib/types'
import { candidates } from '@/features/plan/generator'
import { advance, buildSkillSession, dose, reachedInTraining, stageView } from './skillLogic'

const catalog = buildCatalog(JSON.parse(readFileSync('public/data/exercises.json', 'utf8')) as RawExercise[])

describe('skill paths', () => {
  it('only uses exercises that exist, with matching units', () => {
    for (const s of SKILLS) {
      expect(s.stages.length, s.id).toBeGreaterThanOrEqual(3)
      for (const st of s.stages) {
        for (const d of st.drills) {
          const ex = catalog.get(d.ex)
          expect(ex, `${s.id}: ${d.ex}`).toBeDefined()
          expect(!!d.seconds, `${s.id}: ${d.ex} unit`).toBe(ex!.load === 'time')
        }
        const t = catalog.get(st.test.ex)
        expect(t, `${s.id} test ${st.test.ex}`).toBeDefined()
        expect(!!st.test.seconds, `${s.id} test unit ${st.test.ex}`).toBe(t!.load === 'time')
      }
    }
  })
  it('gets harder from stage to stage (tests never repeat the same goal)', () => {
    for (const s of SKILLS) {
      const keys = s.stages.map((st) => `${st.test.ex}:${st.test.reps ?? st.test.seconds}`)
      expect(new Set(keys).size, s.id).toBe(keys.length)
    }
  })
  it('prerequisites point to real stages', () => {
    for (const s of SKILLS.filter((x) => x.after)) {
      const other = SKILLS.find((x) => x.id === s.after!.skill)
      expect(other, s.id).toBeDefined()
      expect(s.after!.stage).toBeLessThanOrEqual(other!.stages.length)
    }
  })
  it('skill drills never end up in a generated plan', () => {
    expect([...catalog.values()].filter((e) => e.id.startsWith('skill_') && e.pattern !== 'skill')).toEqual([])
    const profile = { equipment: ['bodyweight', 'pullupbar'], limitations: [], goal: 'strength', experience: 'advanced', age: 30, sex: 'male', weightKg: 75 } as never
    expect(candidates('skill', profile, catalog).length).toBeGreaterThan(0) // only reachable on purpose
  })
})

describe('adaptive doses', () => {
  it('grows by 10 % per week in a stage, up to +40 %', () => {
    expect(dose({ ex: 'Pullups', sets: 4, reps: 6 }, 0).reps).toBe(6)
    expect(dose({ ex: 'Pullups', sets: 4, reps: 6 }, 2).reps).toBe(7)
    expect(dose({ ex: 'skill_ctw_handstand', sets: 4, seconds: 30 }, 4).seconds).toBe(40)
    expect(dose({ ex: 'skill_ctw_handstand', sets: 4, seconds: 30 }, 10).seconds).toBe(40)
  })
  it('gets easier after a test far from the goal', () => {
    expect(dose({ ex: 'Inverted_Row', sets: 3, reps: 8 }, 0, 0.3).reps).toBe(6)
  })
  it('keeps single attempts and the warm-up', () => {
    expect(dose({ ex: 'skill_muscleup', sets: 6, reps: 1 }, 3).reps).toBe(1)
    expect(dose({ ex: 'skill_wrist_prep', sets: 1, seconds: 60 }, 3).seconds).toBe(60)
  })
})

describe('progress', () => {
  const pull = SKILLS.find((s) => s.id === 'pullup')!
  const at = (d: string) => new Date(`${d}T18:00:00`).getTime()
  const session = (d: string, ex: string, sets: { reps: number; seconds?: number }[]): Session => ({
    id: d + ex, dayName: 'x', startedAt: at(d), endedAt: at(d) + 60000,
    exercises: [{ exerciseId: ex, target: { exerciseId: ex, sets: 1, repMin: 1, repMax: 1, restSec: 60 }, sets: sets.map((s) => ({ ...s, done: true })) }],
  })
  it('passes a stage when the test is reached in any training after the stage started', () => {
    const p = { id: 'pullup', stage: 2, start: '2026-11-01', stageStart: '2026-11-10' }
    expect(reachedInTraining(pull, p, [session('2026-11-05', 'Pullups', [{ reps: 2 }])])).toBe(false)
    expect(reachedInTraining(pull, p, [session('2026-11-12', 'Pullups', [{ reps: 1 }])])).toBe(true)
    const next = advance(pull, p, '2026-11-12')
    expect(next).toMatchObject({ stage: 3, stageStart: '2026-11-12' })
    expect(advance(pull, { ...p, stage: 4 }).done).toBeDefined()
  })
  it('builds a practice session from the current stage', () => {
    const p = { id: 'pullup', stage: 0, start: '2026-11-01', stageStart: '2026-11-01' }
    const s = buildSkillSession(pull, p, [], catalog)
    expect(s.dayName).toBe('Skill: Klimmzug')
    expect(s.exercises.map((e) => e.exerciseId)).toEqual(['skill_dead_hang', 'Scapular_Pull-Up', 'Inverted_Row'])
    expect(s.exercises[0].sets).toHaveLength(3)
    expect(stageView(pull, p, [session('2026-11-03', 'skill_dead_hang', [{ reps: 0, seconds: 25 }])])!.best).toBe(25)
  })
})
