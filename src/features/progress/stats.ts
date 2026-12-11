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
export function newRecords(session: Session, before: Session[]): ReturnType<typeof recordsAgainst> {
  return recordsAgainst(session, personalRecords(before))
}

/** Same as newRecords, but against an already computed record map (fast path). */
export function recordsAgainst(session: Session, prev: Map<string, Record_>): { exerciseId: string; text: string; set?: { reps: number; weight: number } }[] {
  const now = personalRecords([session])
  const out: { exerciseId: string; text: string; set?: { reps: number; weight: number } }[] = []
  for (const [id, r] of now) {
    const p = prev.get(id)
    if (!p) continue // first time doing it is not a "record"
    if (r.e1rm && (!p.e1rm || r.e1rm.value > p.e1rm.value)) out.push({ exerciseId: id, text: `${r.e1rm.reps} × ${r.e1rm.weight} kg (1RM ≈ ${r.e1rm.value} kg)`, set: { reps: r.e1rm.reps, weight: r.e1rm.weight } })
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
  group: 'training' | 'consistency' | 'strength' | 'nutrition' | 'progress'
  /** 1 = bronze, 2 = silver, 3 = gold */
  tier: 1 | 2 | 3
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
  /** level, rank and skill/challenge progress (optional) */
  level?: number
  rankIndex?: number
  skillStages?: number
  skillsMastered?: number
  challengesDone?: number
  /** longest current habit streak, perfect habit days, posture checks done */
  habitStreak?: number
  perfectDays?: number
  postureChecks?: number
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
  const repsOfKind = (kind: string) => sets.filter((x) => i.catalog.get(x.exerciseId)?.camera === kind).reduce((a, x) => a + x.reps, 0)
  const squats = sets.filter((x) => { const e = i.catalog.get(x.exerciseId); return e?.camera === 'squat' || e?.pattern === 'squat' }).reduce((a, x) => a + x.reps, 0)
  const cleanSets = sets.filter((x) => x.camera && (x.formScore ?? 0) >= 90).length
  const minutes = done.reduce((a, s) => a + Math.max(0, Math.min(240, ((s.endedAt ?? s.startedAt) - s.startedAt) / 60000)), 0)
  const perWeek = new Map<number, number>()
  for (const s of done) perWeek.set(mondayOf(s.startedAt), (perWeek.get(mondayOf(s.startedAt)) ?? 0) + 1)
  const bestWeek = Math.max(0, ...perWeek.values())
  const days = new Set(done.map((s) => new Date(s.startedAt).toDateString()))
  const weekend = done.some((s) => {
    const d = new Date(s.startedAt)
    if (d.getDay() !== 6) return false
    const sun = new Date(d)
    sun.setDate(d.getDate() + 1)
    return days.has(sun.toDateString())
  })
  const loggedDays = new Set(i.food.map((f) => f.date)).size
  const early = done.some((s) => new Date(s.startedAt).getHours() < 7)
  const late = done.some((s) => new Date(s.startedAt).getHours() >= 21)

  const b = (id: string, group: Badge['group'], title: string, text: string, value: number, goal: number, tier: Badge['tier'] = 1): Badge => ({
    id,
    group,
    title,
    text,
    progress: Math.min(1, value / goal),
    unlocked: value >= goal,
    tier,
  })
  const lv = i.level ?? 0
  const rank = i.rankIndex ?? 0
  return [
    // training
    b('first', 'training', 'Der Anfang', 'Erstes Training abgeschlossen', done.length, 1),
    b('w10', 'training', 'Dranbleiben', '10 Trainings', done.length, 10),
    b('w25', 'training', 'Gewohnheit', '25 Trainings', done.length, 25),
    b('w50', 'training', 'Halbes Hundert', '50 Trainings', done.length, 50, 2),
    b('w100', 'training', 'Hundert', '100 Trainings', done.length, 100, 2),
    b('w250', 'training', 'Lebensstil', '250 Trainings', done.length, 250, 3),
    b('min1000', 'training', 'Tausend Minuten', "1'000 Minuten trainiert", minutes, 1000, 2),
    b('week5', 'training', 'Wochenkrieger', '5 Trainings in einer Woche', bestWeek, 5, 2),
    b('weekend', 'training', 'Kein Wochenende', 'Samstag und Sonntag trainiert', weekend ? 1 : 0, 1),
    b('cam10', 'training', 'Beweisführung', '10 Sätze mit der Kamera bestätigt', cameraSets, 10),
    b('cam100', 'training', 'Kamera-Profi', '100 Sätze mit der Kamera bestätigt', cameraSets, 100, 2),
    b('clean25', 'training', 'Saubere Technik', '25 Kamera-Sätze mit Form über 90 %', cleanSets, 25, 3),
    b('early', 'training', 'Frühaufsteher', 'Training vor 7 Uhr gestartet', early ? 1 : 0, 1),
    b('late', 'training', 'Nachteule', 'Training nach 21 Uhr gestartet', late ? 1 : 0, 1),
    // consistency
    b('s2', 'consistency', 'Zwei Wochen', '2 Wochen in Folge dein Wochenziel', streak, 2),
    b('s4', 'consistency', 'Ein Monat', '4 Wochen in Folge dein Wochenziel', streak, 4),
    b('s8', 'consistency', 'Unaufhaltsam', '8 Wochen in Folge dein Wochenziel', streak, 8, 2),
    b('s12', 'consistency', 'Ein Quartal', '12 Wochen in Folge dein Wochenziel', streak, 12, 2),
    b('s26', 'consistency', 'Halbes Jahr', '26 Wochen in Folge dein Wochenziel', streak, 26, 3),
    // strength
    b('pr1', 'strength', 'Neuer Rekord', 'Ersten persönlichen Rekord aufgestellt', prs, 1),
    b('pr10', 'strength', 'Rekordjäger', '10 persönliche Rekorde', prs, 10),
    b('pr50', 'strength', 'Rekordmaschine', '50 persönliche Rekorde', prs, 50, 3),
    b('vol10', 'strength', '10 Tonnen', "10'000 kg insgesamt bewegt", volume, 10000),
    b('vol100', 'strength', '100 Tonnen', "100'000 kg insgesamt bewegt", volume, 100000, 2),
    b('vol500', 'strength', '500 Tonnen', "500'000 kg insgesamt bewegt", volume, 500000, 3),
    b('push100', 'strength', '100 Liegestütze', 'Insgesamt 100 Liegestütze', pushups, 100),
    b('push1000', 'strength', '1000 Liegestütze', 'Insgesamt 1000 Liegestütze', pushups, 1000, 2),
    b('push5000', 'strength', '5000 Liegestütze', 'Insgesamt 5000 Liegestütze', pushups, 5000, 3),
    b('squat1000', 'strength', '1000 Kniebeugen', 'Insgesamt 1000 Kniebeugen', squats, 1000, 2),
    b('jack1000', 'strength', 'Hampelmann-Profi', 'Insgesamt 1000 Hampelmänner', repsOfKind('jack'), 1000),
    b('situp500', 'strength', 'Stahlbauch', 'Insgesamt 500 Sit-ups oder Crunches', repsOfKind('situp'), 500, 2),
    // nutrition
    b('food7', 'nutrition', 'Ernährungs-Profi', '7 Tage in Folge Essen eingetragen', foodDays, 7),
    b('food30', 'nutrition', 'Tagebuch-Held', 'An 30 Tagen Essen eingetragen', loggedDays, 30, 2),
    b('protein7', 'nutrition', 'Proteinmaschine', '7 Tage in Folge Proteinziel erreicht', proteinDays, 7, 2),
    b('protein30', 'nutrition', 'Protein-Legende', '30 Tage in Folge Proteinziel erreicht', proteinDays, 30, 3),
    b('water7', 'nutrition', 'Gut hydriert', '7 Tage in Folge Wasserziel erreicht', waterDays, 7),
    b('water30', 'nutrition', 'Wasserfall', '30 Tage in Folge Wasserziel erreicht', waterDays, 30, 3),
    // level, rank, skills, challenges
    b('lv5', 'progress', 'Level 5', 'Level 5 erreicht', lv, 5),
    b('lv10', 'progress', 'Level 10', 'Level 10 erreicht', lv, 10, 2),
    b('lv25', 'progress', 'Level 25', 'Level 25 erreicht', lv, 25, 3),
    b('rBronze', 'progress', 'Bronze', 'Gesamtrang Bronze erreicht', rank, 2),
    b('rSilver', 'progress', 'Silber', 'Gesamtrang Silber erreicht', rank, 3, 2),
    b('rGold', 'progress', 'Gold', 'Gesamtrang Gold erreicht', rank, 4, 3),
    b('rPlat', 'progress', 'Platin', 'Gesamtrang Platin erreicht', rank, 5, 3),
    b('skill1', 'progress', 'Lernbereit', 'Erste Skill-Stufe geschafft', i.skillStages ?? 0, 1),
    b('skill10', 'progress', 'Fleissig geübt', '10 Skill-Stufen geschafft', i.skillStages ?? 0, 10, 2),
    b('skillDone', 'progress', 'Gemeistert', 'Einen Skill gemeistert', i.skillsMastered ?? 0, 1, 2),
    b('skill3', 'progress', 'Akrobat', '3 Skills gemeistert', i.skillsMastered ?? 0, 3, 3),
    b('ch1', 'progress', 'Herausgefordert', 'Erste Herausforderung geschafft', i.challengesDone ?? 0, 1),
    b('ch5', 'progress', 'Siegesserie', '5 Herausforderungen geschafft', i.challengesDone ?? 0, 5, 3),
    b('habit7', 'progress', 'Dranbleiber', 'Eine Gewohnheit 7 Tage in Folge', i.habitStreak ?? 0, 7),
    b('habit30', 'progress', 'Eiserner Wille', 'Eine Gewohnheit 30 Tage in Folge', i.habitStreak ?? 0, 30, 3),
    b('perfect10', 'progress', 'Perfekte Tage', '10 Tage alle Gewohnheiten erledigt', i.perfectDays ?? 0, 10, 2),
    b('posture1', 'progress', 'Aufrecht', 'Ersten Haltungs-Check gemacht', i.postureChecks ?? 0, 1),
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
