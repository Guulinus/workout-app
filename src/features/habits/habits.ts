// Daily habits: plain check-offs plus a few that tick themselves from app data
// (training done, protein goal, water goal, posture exercises, food logged).

export type AutoKind = 'workout' | 'protein' | 'water' | 'posture' | 'food'

export interface Habit {
  id: string
  title: string
  emoji: string
  /** weekdays it is due, 0 = Monday … 6 = Sunday; missing = every day */
  days?: number[]
  /** ticks itself when the app sees it happened */
  auto?: AutoKind
  /** YYYY-MM-DD, not due before this */
  created: string
}

/** date (YYYY-MM-DD) → ids of habits done that day */
export type HabitLog = Record<string, string[]>

export const AUTO_DE: Record<AutoKind, string> = {
  workout: 'Hakt sich ab, sobald du ein Training beendest',
  protein: 'Hakt sich ab, wenn dein Protein-Ziel erreicht ist',
  water: 'Hakt sich ab, wenn dein Wasser-Ziel erreicht ist',
  posture: 'Hakt sich ab, wenn du die Haltungs-Übungen machst',
  food: 'Hakt sich ab, sobald du etwas einträgst',
}

export const PRESETS: Omit<Habit, 'id' | 'created'>[] = [
  { title: 'Training', emoji: '💪', auto: 'workout', days: [0, 2, 4] },
  { title: 'Protein-Ziel', emoji: '🥩', auto: 'protein' },
  { title: 'Genug Wasser', emoji: '💧', auto: 'water' },
  { title: 'Haltungs-Übungen', emoji: '🧍', auto: 'posture' },
  { title: 'Essen eintragen', emoji: '🍽️', auto: 'food' },
  { title: '10 Minuten lesen', emoji: '📖' },
  { title: '8 Stunden schlafen', emoji: '😴' },
  { title: '10’000 Schritte', emoji: '🚶' },
  { title: 'Dehnen', emoji: '🤸' },
  { title: 'Kalt duschen', emoji: '🚿' },
  { title: 'Meditieren', emoji: '🧘' },
  { title: 'Kein Zucker', emoji: '🍬' },
  { title: 'Kein Handy vor dem Schlafen', emoji: '📵' },
  { title: 'Kein Alkohol', emoji: '🚫' },
]

export const EMOJIS = ['✅', '💪', '🏃', '🚶', '🧘', '🤸', '📖', '✍️', '😴', '💧', '🥗', '🍎', '🥩', '🚿', '🌞', '📵', '🍬', '🚫', '🧠', '🎯', '💊', '🦷', '🧹', '💰', '🎸', '🙏']

export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

const parse = (d: string) => new Date(`${d}T12:00:00`)
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function addDays(date: string, n: number): string {
  const d = parse(date)
  d.setDate(d.getDate() + n)
  return key(d)
}

/** 0 = Monday … 6 = Sunday */
export const weekday = (date: string) => (parse(date).getDay() + 6) % 7

export const isDue = (h: Habit, date: string) => date >= h.created && (!h.days || h.days.length === 0 || h.days.includes(weekday(date)))

export const isDone = (h: Habit, date: string, log: HabitLog | undefined) => !!log?.[date]?.includes(h.id)

/** Days in a row the habit was done on its due days. Today only counts once done (an open today keeps the streak). */
export function streak(h: Habit, log: HabitLog | undefined, today: string): number {
  let n = 0
  let d = today
  for (let i = 0; i < 400 && d >= h.created; i++, d = addDays(d, -1)) {
    if (!isDue(h, d)) continue
    if (isDone(h, d, log)) n++
    else if (d !== today) break
  }
  return n
}

/** Share of due days done in the last `days` days (today included once done). */
export function rate(h: Habit, log: HabitLog | undefined, today: string, days = 30): number {
  let due = 0
  let done = 0
  for (let i = 0; i < days; i++) {
    const d = addDays(today, -i)
    if (d < h.created) break
    if (!isDue(h, d)) continue
    const ok = isDone(h, d, log)
    if (d === today && !ok) continue
    due++
    if (ok) done++
  }
  return due ? done / due : 0
}

export function setDone(log: HabitLog | undefined, date: string, id: string, on: boolean): HabitLog {
  const cur = log?.[date] ?? []
  const nextDay = on ? (cur.includes(id) ? cur : [...cur, id]) : cur.filter((x) => x !== id)
  const next: HabitLog = { ...(log ?? {}), [date]: nextDay }
  if (!nextDay.length) delete next[date]
  // keep a bit more than a year
  const dates = Object.keys(next).sort()
  for (const d of dates.slice(0, Math.max(0, dates.length - 400))) delete next[d]
  return next
}

export function dayProgress(habits: Habit[], log: HabitLog | undefined, date: string) {
  const due = habits.filter((h) => isDue(h, date))
  return { due: due.length, done: due.filter((h) => isDone(h, date, log)).length }
}

/** Longest current streak over all habits (for badges and the Today card). */
export const bestStreak = (habits: Habit[], log: HabitLog | undefined, today: string) => habits.reduce((m, h) => Math.max(m, streak(h, log, today)), 0)

/** Days on which every due habit was done (perfect days). */
export function perfectDays(habits: Habit[], log: HabitLog | undefined): number {
  if (!log || !habits.length) return 0
  return Object.keys(log).filter((d) => {
    const p = dayProgress(habits, log, d)
    return p.due > 0 && p.done >= p.due
  }).length
}
