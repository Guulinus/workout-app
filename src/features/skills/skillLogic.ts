// Skill courses: progress, adaptive doses and the daily practice session.
import { SKILLS, type Drill, type Skill, type SkillTest } from '@/data/skills'
import { todayKey, uid } from '@/lib/id'
import type { Exercise, Session } from '@/lib/types'

export interface SkillAttempt {
  stage: number
  date: string
  value: number
}

export interface SkillProgress {
  id: string
  /** index of the current stage (stages.length = mastered) */
  stage: number
  start: string
  stageStart: string
  attempts?: SkillAttempt[]
  done?: string
}

const DAY = 86400000
const dayStart = (key: string) => new Date(`${key}T00:00:00`).getTime()

export const skillById = (id: string) => SKILLS.find((s) => s.id === id)
export const sessionName = (s: Skill) => `Skill: ${s.name}`

/** Best result for the test exercise since a date (reps or seconds of one set). */
export function bestResult(test: SkillTest, sessions: Session[], since: string): number {
  const from = dayStart(since)
  let best = 0
  for (const s of sessions) {
    if (!s.endedAt || s.startedAt < from) continue
    for (const e of s.exercises) {
      if (e.exerciseId !== test.ex) continue
      for (const x of e.sets) {
        if (!x.done) continue
        best = Math.max(best, test.seconds ? x.seconds ?? 0 : x.reps)
      }
    }
  }
  return best
}

export const testTarget = (t: SkillTest) => t.seconds ?? t.reps ?? 1

export function testLabel(t: SkillTest, ex?: Exercise): string {
  const amount = t.seconds ? `${t.seconds} Sekunden` : `${t.reps} ${t.reps === 1 ? 'Wiederholung' : 'Wiederholungen'}`
  return `${ex?.title ?? t.ex}: ${amount}${t.side ? ' pro Seite' : ''}`
}

/** Practice sessions of this skill since a date. */
export function practiceCount(skill: Skill, sessions: Session[], since: number): number {
  return sessions.filter((s) => s.endedAt && s.startedAt >= since && s.dayName === sessionName(skill)).length
}

/**
 * Dose for a drill. It grows a little every week you stay in a stage (progressive
 * overload) and gets easier when your last test was far from the goal.
 */
export function dose(drill: Drill, weeksInStage: number, lastRatio?: number): { reps?: number; seconds?: number } {
  const grow = 1 + 0.1 * Math.min(4, Math.max(0, weeksInStage))
  const ease = lastRatio !== undefined && lastRatio < 0.5 ? 0.75 : 1
  const f = grow * ease
  if (drill.seconds) {
    // warm-up stays the same
    if (drill.ex === 'skill_wrist_prep') return { seconds: drill.seconds }
    const s = drill.seconds * f
    return { seconds: s < 12 ? Math.max(3, Math.round(s)) : Math.round(s / 5) * 5 }
  }
  // one-rep skill attempts stay single attempts
  if ((drill.reps ?? 0) <= 2) return { reps: drill.reps }
  return { reps: Math.max(1, Math.round((drill.reps ?? 8) * f)) }
}

export interface StageView {
  index: number
  weeks: number
  /** result of the last test attempt relative to the goal (0..1) */
  lastRatio?: number
  best: number
  target: number
}

export function stageView(skill: Skill, p: SkillProgress, sessions: Session[], now = Date.now()): StageView | undefined {
  const st = skill.stages[p.stage]
  if (!st) return undefined
  const weeks = Math.floor((now - dayStart(p.stageStart)) / (7 * DAY))
  const target = testTarget(st.test)
  const tries = (p.attempts ?? []).filter((a) => a.stage === p.stage)
  const best = Math.max(bestResult(st.test, sessions, p.stageStart), ...tries.map((a) => a.value), 0)
  const last = tries[tries.length - 1]
  return { index: p.stage, weeks, lastRatio: last ? last.value / target : undefined, best, target }
}

/** The practice session for today (all drills of the current stage). */
export function buildSkillSession(skill: Skill, p: SkillProgress, sessions: Session[], catalog: Map<string, Exercise>): Session {
  const st = skill.stages[Math.min(p.stage, skill.stages.length - 1)]
  const v = stageView(skill, { ...p, stage: Math.min(p.stage, skill.stages.length - 1) }, sessions)
  const exercises = st.drills
    .filter((dr) => catalog.has(dr.ex))
    .map((dr) => {
      const amount = dose(dr, v?.weeks ?? 0, v?.lastRatio)
      const ex = catalog.get(dr.ex)!
      const reps = amount.reps ?? 0
      const rest = amount.seconds ? 60 : reps <= 3 ? 120 : 90
      return {
        exerciseId: dr.ex,
        target: { exerciseId: dr.ex, sets: dr.sets, repMin: reps, repMax: reps, seconds: amount.seconds, restSec: rest, pattern: ex.pattern },
        sets: Array.from({ length: dr.sets }, () => ({ reps, seconds: amount.seconds, done: false })),
        note: dr.side ? 'Pro Seite' : undefined,
      }
    })
  return { id: uid(), dayName: sessionName(skill), startedAt: Date.now(), exercises }
}

/** Has the current stage's test been reached in normal training? */
export function reachedInTraining(skill: Skill, p: SkillProgress, sessions: Session[]): boolean {
  const st = skill.stages[p.stage]
  return !!st && bestResult(st.test, sessions, p.stageStart) >= testTarget(st.test)
}

/** Next state after a passed test. */
export function advance(skill: Skill, p: SkillProgress, date = todayKey()): SkillProgress {
  const stage = p.stage + 1
  return { ...p, stage, stageStart: date, done: stage >= skill.stages.length ? date : p.done }
}

/** Rough time to master the whole path, in weeks (2–4 weeks per stage). */
export function estimateWeeks(skill: Skill): [number, number] {
  return [skill.stages.length * 2, skill.stages.length * 4]
}
