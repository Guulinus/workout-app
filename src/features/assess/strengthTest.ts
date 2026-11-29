// Strength test: every station is a ladder. Each level is harder than the one before
// (harder variation or more reps). You go up until you fail; that is your level.
// The result then sets the exercise variants in your plan, your focus and skill tips.
import type { Equipment, Exercise, Experience, Plan, Profile } from '@/lib/types'

export interface TestLevel {
  ex: string
  reps?: number
  seconds?: number
  side?: boolean
}

export type StationId = 'push' | 'pull' | 'legs' | 'core' | 'shoulders'

export interface Station {
  id: StationId
  name: string
  what: string
  levels: TestLevel[]
}

const L = (ex: string, dose: { r?: number; s?: number; side?: boolean }): TestLevel => ({ ex, reps: dose.r, seconds: dose.s, side: dose.side })

export const STATIONS: Record<StationId, Station> = {
  push: {
    id: 'push', name: 'Drücken', what: 'Brust und Trizeps',
    levels: [
      L('custom_wall_pushup', { r: 15 }), L('Incline_Push-Up', { r: 12 }), L('custom_knee_pushup', { r: 10 }), L('Pushups', { r: 10 }),
      L('Pushups', { r: 20 }), L('Push-Ups_With_Feet_Elevated', { r: 12 }), L('custom_archer_pushup', { r: 6, side: true }), L('Single-Arm_Push-Up', { r: 3, side: true }),
    ],
  },
  pull: {
    id: 'pull', name: 'Ziehen', what: 'Rücken und Bizeps',
    levels: [
      L('skill_dead_hang', { s: 30 }), L('Inverted_Row', { r: 10 }), L('custom_negative_pullup', { r: 3 }), L('Pullups', { r: 1 }),
      L('Pullups', { r: 5 }), L('Pullups', { r: 10 }), L('skill_explosive_pullup', { r: 5 }), L('skill_muscleup', { r: 1 }),
    ],
  },
  legs: {
    id: 'legs', name: 'Beine', what: 'Oberschenkel und Po',
    levels: [
      L('Bodyweight_Squat', { r: 20 }), L('Bodyweight_Squat', { r: 40 }), L('Split_Squats', { r: 12, side: true }), L('custom_bulgarian_split_squat', { r: 10, side: true }),
      L('skill_box_pistol', { r: 5, side: true }), L('custom_pistol_squat', { r: 1, side: true }), L('custom_pistol_squat', { r: 5, side: true }),
    ],
  },
  core: {
    id: 'core', name: 'Rumpf', what: 'Bauch und Körperspannung',
    levels: [
      L('Plank', { s: 30 }), L('Plank', { s: 60 }), L('custom_hollow_hold', { s: 30 }), L('skill_tuck_lsit', { s: 10 }), L('skill_one_leg_lsit', { s: 10, side: true }), L('skill_lsit', { s: 10 }),
    ],
  },
  shoulders: {
    id: 'shoulders', name: 'Schultern', what: 'Schultern über Kopf',
    levels: [
      L('custom_pike_pushup', { r: 5 }), L('custom_pike_pushup', { r: 12 }), L('skill_elevated_pike', { r: 8 }), L('skill_ctw_handstand', { s: 30 }),
      L('skill_hspu_negative', { r: 3 }), L('Handstand_Push-Ups', { r: 1 }), L('Handstand_Push-Ups', { r: 5 }),
    ],
  },
}

/** Pull station without a bar: rows only. */
const PULL_NO_BAR: Station = {
  id: 'pull', name: 'Ziehen', what: 'Rücken und Bizeps (ohne Stange)',
  levels: [L('custom_towel_row', { r: 10 }), L('custom_towel_row', { r: 20 }), L('Inverted_Row', { r: 10 }), L('Inverted_Row', { r: 20 })],
}

export function stationsFor(equipment: Equipment[]): Station[] {
  const bar = equipment.includes('pullupbar') || equipment.includes('machine')
  return [STATIONS.push, bar ? STATIONS.pull : PULL_NO_BAR, STATIONS.legs, STATIONS.shoulders, STATIONS.core]
}

export const levelTarget = (l: TestLevel) => l.seconds ?? l.reps ?? 1

export interface StationResult {
  station: StationId
  /** index of the highest level passed, -1 = none */
  passed: number
  /** what you managed at the level you failed (reps or seconds) */
  value: number
  levels: number
}

/** 0–100: passed levels plus partial credit for the failed one. */
export function stationScore(r: StationResult, st: Station): number {
  const next = st.levels[r.passed + 1]
  const partial = next ? Math.min(0.99, r.value / levelTarget(next)) : 0
  return Math.round(((r.passed + 1 + partial) / st.levels.length) * 100)
}

export interface TestSummary {
  date: string
  results: StationResult[]
  score: number
}

export function summarize(results: StationResult[], stations: Station[], date: string): TestSummary {
  const scores = results.map((r) => stationScore(r, stations.find((s) => s.id === r.station)!))
  return { date, results, score: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0 }
}

export function experienceFrom(score: number): Experience {
  return score < 45 ? 'beginner' : score < 70 ? 'intermediate' : 'advanced'
}

/** Weakest stations (clearly below your own average) become the training focus. */
export function focusFrom(results: StationResult[], stations: Station[]): StationId[] {
  const scored = results.map((r) => ({ id: r.station, s: stationScore(r, stations.find((x) => x.id === r.station)!) }))
  if (scored.length < 2) return []
  const avg = scored.reduce((a, b) => a + b.s, 0) / scored.length
  return scored.filter((x) => x.s < avg - 12).sort((a, b) => a.s - b.s).slice(0, 2).map((x) => x.id)
}

/** The variation you should train with: the hardest level you passed (at least the first). */
export function workingExercise(r: StationResult, st: Station): string {
  return st.levels[Math.max(0, r.passed)].ex
}

const STATION_PATTERN: Partial<Record<StationId, string[]>> = {
  push: ['push_h'],
  pull: ['pull_v'],
  legs: ['squat', 'lunge'],
  shoulders: ['push_v'],
}

/**
 * Swap bodyweight exercises in the plan for the variation that fits your test result.
 * Weighted exercises stay as they are (their weights already progress on their own).
 */
export function adaptPlan(plan: Plan, results: StationResult[], stations: Station[], catalog: Map<string, Exercise>): { plan: Plan; changes: string[] } {
  const changes: string[] = []
  const days = plan.days.map((d) => ({
    ...d,
    exercises: d.exercises.map((pe) => {
      const ex = catalog.get(pe.exerciseId)
      if (!ex || ex.load !== 'bodyweight' || !ex.pattern) return pe
      for (const r of results) {
        const st = stations.find((s) => s.id === r.station)
        const pats = STATION_PATTERN[r.station]
        if (!st || !pats?.includes(ex.pattern)) continue
        // hardest passed level whose exercise has the same movement pattern
        const fit = st.levels.slice(0, Math.max(1, r.passed + 1)).map((l) => catalog.get(l.ex)).filter((e): e is Exercise => !!e && e.pattern === ex.pattern).pop()
        if (fit && fit.id !== ex.id) {
          changes.push(`${ex.title} → ${fit.title}`)
          return { ...pe, exerciseId: fit.id, weightKg: undefined }
        }
      }
      return pe
    }),
  }))
  return { plan: { ...plan, days }, changes: [...new Set(changes)] }
}

/** Skills that fit your current level. */
export function skillTips(results: StationResult[]): string[] {
  const p = (id: StationId) => results.find((r) => r.station === id)?.passed ?? -1
  const tips: string[] = []
  if (p('pull') < 3) tips.push('pullup')
  else if (p('pull') >= 5) tips.push('muscleup', 'frontlever')
  else tips.push('frontlever')
  if (p('shoulders') >= 3) tips.push('hspu')
  else tips.push('handstand')
  if (p('core') >= 3) tips.push('lsit')
  if (p('legs') >= 3) tips.push('pistol')
  if (p('push') >= 4) tips.push('oap')
  if (tips.length < 3) tips.push('crow')
  return [...new Set(tips)].slice(0, 3)
}

export function profileUpdate(profile: Profile, summary: TestSummary): Profile {
  return { ...profile, experience: experienceFrom(summary.score) }
}
