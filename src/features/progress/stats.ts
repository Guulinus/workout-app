import type { Exercise, FoodEntry, Session, WaterDay } from '@/lib/types'
import { oneRepMax } from '@/features/plan/progression'

// ---------------------------------------------------------------------------
// Personal records
// ---------------------------------------------------------------------------
export interface Record_ {
  exerciseId: string
  /** best estimated 1RM (weighted exercises) */
  e1rm?: { value: number; weight: number; reps: number; date: number }
  maxReps?: { value: number; date: number }
  maxSeconds?: { value: number; date: number }
}

export function personalRecords(sessions: Session[]): Map<string, Record_> {
  const out = new Map<string, Record_>()
  for (const s of [...sessions].sort((a, b) => a.startedAt - b.startedAt)) {
    for (const e of s.exercises) {
      const r = out.get(e.exerciseId) ?? { exerciseId: e.exerciseId }
      for (const set of e.sets) {
        if (!set.done) continue
        if (set.weightKg && set.reps) {
          const v = oneRepMax(set.weightKg, set.reps)
          if (!r.e1rm || v > r.e1rm.value) r.e1rm = { value: v, weight: set.weightKg, reps: set.reps, date: s.startedAt }
        } else if (set.seconds) {
          if (!r.maxSeconds || set.seconds > r.maxSeconds.value) r.maxSeconds = { value: set.seconds, date: s.startedAt }
        } else if (set.reps) {
          if (!r.maxReps || set.reps > r.maxReps.value) r.maxReps = { value: set.reps, date: s.startedAt }
        }
      }
      out.set(e.exerciseId, r)
    }
  }
  return out
}

/** Records broken by `session` compared to everything before it. */
export function newRecords(session: Session, before: Session[]): { exerciseId: string; text: string }[] {
  return recordsAgainst(session, personalRecords(before))
}

/** Same as newRecords, but against an already computed record map (fast path). */
export function recordsAgainst(session: Session, prev: Map<string, Record_>): { exerciseId: string; text: string }[] {
  const now = personalRecords([session])
  const out: { exerciseId: string; text: string }[] = []
  for (const [id, r] of now) {
    const p = prev.get(id)
    if (!p) continue // first time doing it is not a "record"
    if (r.e1rm && (!p.e1rm || r.e1rm.value > p.e1rm.value)) out.push({ exerciseId: id, text: `${r.e1rm.reps} × ${r.e1rm.weight} kg (1RM ≈ ${r.e1rm.value} kg)` })
    else if (r.maxReps && (!p.maxReps || r.maxReps.value > p.maxReps.value) && !r.e1rm) out.push({ exerciseId: id, text: `${r.maxReps.value} Wiederholungen` })
    else if (r.maxSeconds && (!p.maxSeconds || r.maxSeconds.value > p.maxSeconds.value)) out.push({ exerciseId: id, text: `${r.maxSeconds.value} Sekunden` })
  }
  return out
}

// ---------------------------------------------------------------------------
// Muscle load for the heatmap
// ---------------------------------------------------------------------------
export type Region =
  | 'chest' | 'shoulders' | 'biceps' | 'forearms' | 'abs' | 'quads' | 'adductors'
  | 'traps' | 'lats' | 'middleback' | 'lowerback' | 'triceps' | 'glutes' | 'hamstrings' | 'calves'

const MUSCLE_REGION: Record<string, Region> = {
  abdominals: 'abs',
  abductors: 'glutes',
  adductors: 'adductors',
  biceps: 'biceps',
  calves: 'calves',
  chest: 'chest',
  forearms: 'forearms',
  glutes: 'glutes',
  hamstrings: 'hamstrings',
  lats: 'lats',
  'lower back': 'lowerback',
  'middle back': 'middleback',
  neck: 'traps',
  quadriceps: 'quads',
  shoulders: 'shoulders',
  traps: 'traps',
  triceps: 'triceps',
}

/** Hard sets per region (primary muscle = 1, secondary = 0.5) since `since`. */
export function muscleLoad(sessions: Session[], catalog: Map<string, Exercise>, since: number): Record<Region, number> {
  const load = {} as Record<Region, number>
  for (const s of sessions) {
    if (s.startedAt < since) continue
    for (const e of s.exercises) {
      const ex = catalog.get(e.exerciseId)
      if (!ex) continue
      const sets = e.sets.filter((x) => x.done).length
      if (!sets) continue
      for (const m of ex.primary) {
        const r = MUSCLE_REGION[m]
        if (r) load[r] = (load[r] ?? 0) + sets
      }
      for (const m of ex.secondary) {
        const r = MUSCLE_REGION[m]
        if (r) load[r] = (load[r] ?? 0) + sets * 0.5
      }
    }
  }
  return load
}

// ---------------------------------------------------------------------------
// Week review
// ---------------------------------------------------------------------------
export function weekSummary(sessions: Session[], food: FoodEntry[], from: number, to: number) {
  const s = sessions.filter((x) => x.endedAt && x.startedAt >= from && x.startedAt < to)
  const sets = s.flatMap((x) => x.exercises.flatMap((e) => e.sets.filter((y) => y.done)))
  const days = new Map<string, { kcal: number; protein: number }>()
  for (const f of food) {
    const t = new Date(`${f.date}T12:00:00`).getTime()
    if (t < from || t >= to) continue
    const d = days.get(f.date) ?? { kcal: 0, protein: 0 }
    days.set(f.date, { kcal: d.kcal + f.kcal, protein: d.protein + f.protein })
  }
  const n = days.size
  return {
    workouts: s.length,
    minutes: Math.round(s.reduce((a, x) => a + ((x.endedAt ?? x.startedAt) - x.startedAt), 0) / 60000),
    volume: Math.round(sets.reduce((a, x) => a + x.reps * (x.weightKg ?? 0), 0)),
    avgKcal: n ? Math.round([...days.values()].reduce((a, d) => a + d.kcal, 0) / n) : 0,
    avgProtein: n ? Math.round([...days.values()].reduce((a, d) => a + d.protein, 0) / n) : 0,
    loggedDays: n,
  }
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------
export interface Badge {
  id: string
  title: string
  text: string
  /** 0..1 */
  progress: number
  unlocked: boolean
  group: 'training' | 'consistency' | 'strength' | 'nutrition'
}

export interface BadgeInput {
  sessions: Session[]
  catalog: Map<string, Exercise>
  food: FoodEntry[]
  water: WaterDay[]
  waterGoal: number
  proteinGoal: number
  daysPerWeek: number
  now?: number
}

const WEEK = 7 * 86400000
function mondayOf(t: number): number {
  const d = new Date(t)
  const day = (d.getDay() + 6) % 7
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - day)
  return d.getTime()
}

/** Longest run of consecutive weeks in which the weekly training goal was reached. */
export function bestWeekStreak(sessions: Session[], daysPerWeek: number): number {
  const counts = new Map<number, number>()
  for (const s of sessions) if (s.endedAt) counts.set(mondayOf(s.startedAt), (counts.get(mondayOf(s.startedAt)) ?? 0) + 1)
  const weeks = [...counts.entries()].filter(([, c]) => c >= daysPerWeek).map(([w]) => w).sort((a, b) => a - b)
  let best = 0
  let run = 0
  let prev = -Infinity
  for (const w of weeks) {
    // allow a 1 h tolerance for daylight saving changes
    run = Math.abs(w - prev - WEEK) < 3600000 * 2 ? run + 1 : 1
    best = Math.max(best, run)
    prev = w
  }
  return best
}

function maxConsecutiveDays(dates: string[]): number {
  const sorted = [...new Set(dates)].sort()
  let best = 0
  let run = 0
  let prev = ''
  for (const d of sorted) {
    const p = new Date(`${d}T12:00:00`)
    p.setDate(p.getDate() - 1)
    const yesterday = `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}-${String(p.getDate()).padStart(2, '0')}`
    run = prev === yesterday ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

export function computeBadges(i: BadgeInput): Badge[] {
  const done = i.sessions.filter((s) => s.endedAt)
  const sets = done.flatMap((s) => s.exercises.flatMap((e) => e.sets.filter((x) => x.done).map((x) => ({ ...x, exerciseId: e.exerciseId }))))
  const volume = sets.reduce((a, x) => a + x.reps * (x.weightKg ?? 0), 0)
  const cameraSets = sets.filter((x) => x.camera).length
  const pushups = sets.filter((x) => i.catalog.get(x.exerciseId)?.camera === 'pushup').reduce((a, x) => a + x.reps, 0)
  const streak = bestWeekStreak(done, i.daysPerWeek)
  let prs = 0
  for (const n of recordCounts(done).values()) prs += n
  const foodDays = maxConsecutiveDays(i.food.map((f) => f.date))
  const waterDays = maxConsecutiveDays(i.water.filter((w) => w.ml >= i.waterGoal).map((w) => w.date))
  const proteinByDay = new Map<string, number>()
  for (const f of i.food) proteinByDay.set(f.date, (proteinByDay.get(f.date) ?? 0) + f.protein)
  const proteinDays = maxConsecutiveDays([...proteinByDay.entries()].filter(([, p]) => p >= i.proteinGoal).map(([d]) => d))
  const early = done.some((s) => new Date(s.startedAt).getHours() < 7)
  const late = done.some((s) => new Date(s.startedAt).getHours() >= 21)

  const b = (id: string, group: Badge['group'], title: string, text: string, value: number, goal: number): Badge => ({
    id,
    group,
    title,
    text,
    progress: Math.min(1, value / goal),
    unlocked: value >= goal,
  })
  return [
    b('first', 'training', 'Der Anfang', 'Erstes Training abgeschlossen', done.length, 1),
    b('w10', 'training', 'Dranbleiben', '10 Trainings', done.length, 10),
    b('w25', 'training', 'Gewohnheit', '25 Trainings', done.length, 25),
    b('w50', 'training', 'Halbes Hundert', '50 Trainings', done.length, 50),
    b('w100', 'training', 'Hundert', '100 Trainings', done.length, 100),
    b('s2', 'consistency', 'Zwei Wochen', '2 Wochen in Folge dein Wochenziel', streak, 2),
    b('s4', 'consistency', 'Ein Monat', '4 Wochen in Folge dein Wochenziel', streak, 4),
    b('s8', 'consistency', 'Unaufhaltsam', '8 Wochen in Folge dein Wochenziel', streak, 8),
    b('pr1', 'strength', 'Neuer Rekord', 'Ersten persönlichen Rekord aufgestellt', prs, 1),
    b('pr10', 'strength', 'Rekordjäger', '10 persönliche Rekorde', prs, 10),
    b('vol10', 'strength', '10 Tonnen', "10'000 kg insgesamt bewegt", volume, 10000),
    b('vol100', 'strength', '100 Tonnen', "100'000 kg insgesamt bewegt", volume, 100000),
    b('push100', 'strength', '100 Liegestütze', 'Insgesamt 100 Liegestütze', pushups, 100),
    b('push1000', 'strength', '1000 Liegestütze', 'Insgesamt 1000 Liegestütze', pushups, 1000),
    b('cam10', 'training', 'Beweisführung', '10 Sätze mit der Kamera bestätigt', cameraSets, 10),
    b('early', 'training', 'Frühaufsteher', 'Training vor 7 Uhr gestartet', early ? 1 : 0, 1),
    b('late', 'training', 'Nachteule', 'Training nach 21 Uhr gestartet', late ? 1 : 0, 1),
    b('food7', 'nutrition', 'Ernährungs-Profi', '7 Tage in Folge Essen eingetragen', foodDays, 7),
    b('protein7', 'nutrition', 'Proteinmaschine', '7 Tage in Folge Proteinziel erreicht', proteinDays, 7),
    b('water7', 'nutrition', 'Gut hydriert', '7 Tage in Folge Wasserziel erreicht', waterDays, 7),
  ]
}

/**
 * Number of records per session, computed in one pass over the history
 * (instead of re-reading all earlier sessions for every session).
 */
export function recordCounts(sessions: Session[]): Map<string, number> {
  const sorted = sessions.filter((s) => s.endedAt).sort((a, b) => a.startedAt - b.startedAt)
  const best = new Map<string, Record_>()
  const out = new Map<string, number>()
  for (const s of sorted) {
    out.set(s.id, recordsAgainst(s, best).length)
    for (const [id, r] of personalRecords([s])) {
      const b = best.get(id)
      if (!b) {
        best.set(id, r)
        continue
      }
      best.set(id, {
        exerciseId: id,
        e1rm: !b.e1rm || (r.e1rm && r.e1rm.value > b.e1rm.value) ? r.e1rm ?? b.e1rm : b.e1rm,
        maxReps: !b.maxReps || (r.maxReps && r.maxReps.value > b.maxReps.value) ? r.maxReps ?? b.maxReps : b.maxReps,
        maxSeconds: !b.maxSeconds || (r.maxSeconds && r.maxSeconds.value > b.maxSeconds.value) ? r.maxSeconds ?? b.maxSeconds : b.maxSeconds,
      })
    }
  }
  return out
}
