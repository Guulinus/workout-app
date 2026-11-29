// Time-boxed challenges ("1000 push-ups in 30 days"). Progress is computed from the
// normal training and nutrition data since the day the challenge was started.
import type { Exercise, FoodEntry, Session, WaterDay } from '@/lib/types'

export type Metric = 'pushups' | 'squats' | 'jacks' | 'situps' | 'pushupDays' | 'workouts' | 'volume' | 'cameraSets' | 'proteinDays' | 'waterDays'
export type RepKind = 'pushups' | 'squats' | 'jacks' | 'situps'

export interface ChallengeDef {
  id: string
  title: string
  text: string
  metric: Metric
  goal: number
  days: number
  unit: string
  /** exercise to count a quick set with the camera */
  exerciseId?: string
}

export const CHALLENGES: ChallengeDef[] = [
  { id: 'push1000', title: '1000 Liegestütze', text: '1000 Liegestütze in 30 Tagen, verteilt wie du willst.', metric: 'pushups', goal: 1000, days: 30, unit: 'Wdh.', exerciseId: 'Pushups' },
  { id: 'pushDays', title: 'Liegestütz-Serie', text: 'An 20 von 30 Tagen mindestens 20 Liegestütze.', metric: 'pushupDays', goal: 20, days: 30, unit: 'Tage', exerciseId: 'Pushups' },
  { id: 'squat500', title: '500 Kniebeugen', text: '500 Kniebeugen in 30 Tagen.', metric: 'squats', goal: 500, days: 30, unit: 'Wdh.', exerciseId: 'Bodyweight_Squat' },
  { id: 'jacks1000', title: '1000 Hampelmänner', text: '1000 Hampelmänner in 14 Tagen. Gut als Aufwärmen.', metric: 'jacks', goal: 1000, days: 14, unit: 'Wdh.', exerciseId: 'Star_Jump' },
  { id: 'situp300', title: '300 Sit-ups', text: '300 Sit-ups in 21 Tagen.', metric: 'situps', goal: 300, days: 21, unit: 'Wdh.', exerciseId: 'Sit-Up' },
  { id: 'workouts12', title: '12 Trainings', text: '12 Trainings in 4 Wochen, also 3 pro Woche.', metric: 'workouts', goal: 12, days: 28, unit: 'Trainings' },
  { id: 'volume10t', title: '10 Tonnen', text: 'Bewege in 30 Tagen insgesamt 10\'000 kg.', metric: 'volume', goal: 10000, days: 30, unit: 'kg' },
  { id: 'camera50', title: 'Kamera-Profi', text: 'Bestätige 50 Sätze mit der Kamera in 30 Tagen.', metric: 'cameraSets', goal: 50, days: 30, unit: 'Sätze' },
  { id: 'protein7', title: 'Protein-Woche', text: 'Erreiche dein Proteinziel an 7 Tagen in Folge.', metric: 'proteinDays', goal: 7, days: 7, unit: 'Tage' },
  { id: 'water14', title: 'Trink-Challenge', text: 'Erreiche dein Wasserziel an 14 Tagen in Folge.', metric: 'waterDays', goal: 14, days: 14, unit: 'Tage' },
]

export interface ActiveChallenge {
  id: string
  /** YYYY-MM-DD */
  start: string
}

export interface ChallengeData {
  sessions: Session[]
  food: FoodEntry[]
  water: WaterDay[]
  proteinGoal: number
  waterGoal: number
  kindOf: (exerciseId: string) => RepKind | undefined
}

export interface ChallengeProgress {
  value: number
  goal: number
  pct: number
  /** day number since start, 1-based */
  day: number
  daysLeft: number
  done: boolean
  /** time is up without reaching the goal */
  failed: boolean
  /** value you should have by today to finish in time */
  pace: number
  /** what is left for today to stay on pace (rep and volume challenges) */
  today: number
}

const DAY = 86400000
const dayStart = (key: string) => new Date(`${key}T00:00:00`).getTime()
const keyOf = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Exercise type from the catalog, for counting reps of a kind. */
export function repKind(ex?: Exercise): RepKind | undefined {
  if (!ex) return undefined
  if (ex.camera === 'pushup') return 'pushups'
  if (ex.camera === 'jack') return 'jacks'
  if (ex.camera === 'situp') return 'situps'
  if (ex.camera === 'squat' || ex.pattern === 'squat') return 'squats'
  return undefined
}

export function challengeProgress(def: ChallengeDef, start: string, d: ChallengeData, now = Date.now()): ChallengeProgress {
  const from = dayStart(start)
  const to = from + def.days * DAY
  const inWindow = (t: number) => t >= from && t < to
  const sessions = d.sessions.filter((s) => s.endedAt && inWindow(s.startedAt))
  const sets = sessions.flatMap((s) => s.exercises.flatMap((e) => e.sets.filter((x) => x.done).map((x) => ({ ...x, exerciseId: e.exerciseId, t: s.startedAt }))))
  const repsOf = (k: RepKind) => sets.filter((x) => d.kindOf(x.exerciseId) === k).reduce((a, x) => a + x.reps, 0)

  let value = 0
  let broken = false
  switch (def.metric) {
    case 'pushups':
    case 'squats':
    case 'jacks':
    case 'situps':
      value = repsOf(def.metric)
      break
    case 'pushupDays': {
      const byDay = new Map<string, number>()
      for (const x of sets) if (d.kindOf(x.exerciseId) === 'pushups') byDay.set(keyOf(x.t), (byDay.get(keyOf(x.t)) ?? 0) + x.reps)
      value = [...byDay.values()].filter((n) => n >= 20).length
      break
    }
    case 'workouts':
      value = sessions.length
      break
    case 'volume':
      value = Math.round(sets.reduce((a, x) => a + x.reps * (x.weightKg ?? 0), 0))
      break
    case 'cameraSets':
      value = sets.filter((x) => x.camera).length
      break
    case 'proteinDays': {
      const byDay = new Map<string, number>()
      for (const f of d.food) if (inWindow(dayStart(f.date))) byDay.set(f.date, (byDay.get(f.date) ?? 0) + f.protein)
      ;({ n: value, broken } = streakFrom(start, def.days, (k) => (byDay.get(k) ?? 0) >= d.proteinGoal, now))
      break
    }
    case 'waterDays': {
      const ok = new Set(d.water.filter((w) => w.ml >= d.waterGoal).map((w) => w.date))
      ;({ n: value, broken } = streakFrom(start, def.days, (k) => ok.has(k), now))
      break
    }
  }

  const day = Math.min(def.days, Math.max(1, Math.floor((now - from) / DAY) + 1))
  const ended = now >= to
  const done = value >= def.goal
  const pace = Math.ceil((def.goal * day) / def.days)
  const today = ['pushups', 'squats', 'jacks', 'situps', 'volume'].includes(def.metric) ? Math.max(0, pace - value) : 0
  return { value, goal: def.goal, pct: Math.min(1, value / def.goal), day, daysLeft: ended ? 0 : def.days - day + 1, done, failed: !done && (ended || broken), pace, today }
}

/**
 * Days in a row from the start that meet the condition. A missed past day ends the
 * streak (the challenge failed). Today may still be open, so it does not count as missed.
 */
function streakFrom(start: string, days: number, ok: (key: string) => boolean, now: number): { n: number; broken: boolean } {
  let n = 0
  for (let i = 0; i < days; i++) {
    const t = dayStart(start) + i * DAY + 12 * 3600000
    if (t > now + 12 * 3600000) break
    const k = keyOf(t)
    if (ok(k)) n++
    else if (k !== keyOf(now)) return { n, broken: true }
  }
  return { n, broken: false }
}
