// Which reminders to send in the next days. Pure function: the app works it out from
// your local data and hands the list to the push server, which only sends it on time.
import type { NotifyPrefs, Session } from '@/lib/types'

export interface PushItem {
  at: number
  title: string
  body: string
  tag: string
  /** where a tap leads, e.g. "./?go=workout" */
  url?: string
  badge?: number
  urgent?: boolean
}

export interface ScheduleInput {
  now: Date
  prefs: NotifyPrefs
  sessions: Pick<Session, 'startedAt' | 'endedAt' | 'exercises'>[]
  goalDays: number
  /** upcoming plan days in order (next first) */
  planDays: { name: string; exercises: number; minutes: number }[]
  /** muscle groups that will start to sink soon */
  fading: { name: string; label: string; fadesAt: number }[]
  /** dates (YYYY-MM-DD) with at least one food entry in the last 7 days, today included */
  foodDays: string[]
}

const DAY = 86_400_000
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const at = (d: Date, minutes: number) => {
  const x = new Date(d)
  x.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
  return x.getTime()
}
const weekday = (d: Date) => (d.getDay() + 6) % 7
function monday(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - weekday(x))
  return x
}

export const DEFAULT_DAYS: Record<number, number[]> = { 1: [2], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] }

export function defaultPrefs(daysPerWeek = 3): NotifyPrefs {
  return { on: false, training: true, days: DEFAULT_DAYS[daysPerWeek] ?? [0, 2, 4], time: 18 * 60, streak: true, ranks: true, food: true, foodTime: 20 * 60, water: false, rest: true, weekly: true }
}

/** Your week streak as on the Today screen (weeks in a row with your training goal reached). */
export function weekStreak(sessions: ScheduleInput['sessions'], goalDays: number, now: Date): { streak: number; thisWeek: number } {
  const start = monday(now).getTime()
  const inWeek = (from: number) => sessions.filter((s) => s.endedAt && s.startedAt >= from && s.startedAt < from + 7 * DAY).length
  const thisWeek = inWeek(start)
  let streak = 0
  for (let w = 1; w < 60; w++) {
    if (inWeek(start - w * 7 * DAY) >= goalDays) streak++
    else break
  }
  return { streak, thisWeek }
}

export function buildSchedule(x: ScheduleInput): PushItem[] {
  const { now, prefs } = x
  const t = now.getTime()
  const items: PushItem[] = []
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const trainedToday = x.sessions.some((s) => s.endedAt && s.startedAt >= today.getTime())

  if (prefs.training && x.planDays.length) {
    let k = 0
    for (let i = 0; i < 9; i++) {
      const d = new Date(today.getTime() + i * DAY + 3 * 3600_000)
      if (!prefs.days.includes(weekday(d))) continue
      const when = at(d, prefs.time)
      const day = x.planDays[k % x.planDays.length]
      if (i === 0 && trainedToday) continue
      k++
      if (when <= t) continue
      items.push({ at: when, tag: `training-${dayKey(d)}`, title: `Heute: ${day.name}`, body: `${day.exercises} Übungen, etwa ${day.minutes} Minuten. Tippe, um gleich zu starten.`, url: './?go=workout', badge: 1 })
    }
  }

  const { streak, thisWeek } = weekStreak(x.sessions, x.goalDays, now)
  if (prefs.streak && streak > 0 && thisWeek < x.goalDays) {
    const sat = new Date(monday(now).getTime() + 5 * DAY + 3 * 3600_000)
    const when = at(sat, 10 * 60)
    const missing = x.goalDays - thisWeek
    if (when > t) items.push({ at: when, tag: 'streak', title: `Deine Serie: ${streak} ${streak === 1 ? 'Woche' : 'Wochen'}`, body: `Noch ${missing} ${missing === 1 ? 'Training' : 'Trainings'} bis Sonntag, dann geht sie weiter.`, url: './?go=workout' })
  }

  if (prefs.ranks) {
    for (const f of x.fading) {
      const warn = new Date(f.fadesAt - 2 * DAY)
      const when = at(warn, 17 * 60)
      if (when <= t || when > t + 14 * DAY) continue
      items.push({ at: when, tag: `rank-${f.name}`, title: `${f.name} sinkt in 2 Tagen`, body: `Ein Training für ${f.name} bis ${new Date(f.fadesAt).toLocaleDateString('de-CH', { weekday: 'long' })} hält deinen Rang ${f.label}.`, url: './?go=ranks' })
    }
  }

  // food: only if you actually use the diary (3 of the last 7 days)
  if (prefs.food && x.foodDays.length >= 3) {
    for (let i = 0; i < 8; i++) {
      const d = new Date(today.getTime() + i * DAY + 3 * 3600_000)
      if (i === 0 && x.foodDays.includes(dayKey(d))) continue
      const when = at(d, prefs.foodTime)
      if (when <= t) continue
      items.push({ at: when, tag: `food-${dayKey(d)}`, title: 'Essen eintragen', body: i === 0 ? 'Heute ist noch nichts eingetragen. Ein Foto reicht, Forge erkennt den Rest.' : 'Trag ein, was du heute gegessen hast, damit deine Ziele stimmen.', url: './?go=nutrition' })
    }
  }

  if (prefs.water) {
    for (let i = 0; i < 4; i++) {
      for (const m of [10 * 60 + 30, 14 * 60, 17 * 60]) {
        const when = at(new Date(today.getTime() + i * DAY + 3 * 3600_000), m)
        if (when > t) items.push({ at: when, tag: 'water', title: 'Ein Glas Wasser', body: 'Kurz trinken, dann weiter.', url: './?go=nutrition' })
      }
    }
  }

  if (prefs.weekly) {
    const sun = new Date(monday(now).getTime() + 6 * DAY + 3 * 3600_000)
    const when = at(sun, 19 * 60)
    if (when > t) {
      const week = x.sessions.filter((s) => s.endedAt && s.startedAt >= monday(now).getTime())
      const kg = Math.round(week.reduce((a, s) => a + s.exercises.reduce((b, e) => b + e.sets.filter((z) => z.done).reduce((c, z) => c + z.reps * (z.weightKg ?? 0), 0), 0), 0))
      const body = week.length
        ? `${week.length} ${week.length === 1 ? 'Training' : 'Trainings'}${kg ? `, ${kg.toLocaleString('de-CH')} kg bewegt` : ''}. ${week.length >= x.goalDays ? 'Wochenziel geschafft!' : `Ziel waren ${x.goalDays}.`}`
        : 'Diese Woche noch kein Training. Nächste Woche geht es weiter, plan dir schon mal einen Tag ein.'
      items.push({ at: when, tag: 'weekly', title: 'Deine Woche', body, url: './?go=progress' })
    }
  }

  return items.sort((a, b) => a.at - b.at).slice(0, 80)
}
