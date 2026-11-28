// Experience points and levels: every workout pays out XP, records and camera proof pay extra.
import type { Session } from '@/lib/types'
import { newRecords, recordCounts } from './stats'

export const XP = {
  workout: 50,
  set: 10,
  /** per 100 kg moved */
  volume: 1,
  record: 40,
  cameraSet: 5,
}

export interface XpBreakdown {
  total: number
  parts: { label: string; xp: number }[]
}

export function xpForSession(s: Session, before: Session[], knownRecords?: number): XpBreakdown {
  const sets = s.exercises.flatMap((e) => e.sets.filter((x) => x.done))
  const volume = sets.reduce((a, x) => a + x.reps * (x.weightKg ?? 0), 0)
  const records = knownRecords ?? newRecords(s, before).length
  const camera = sets.filter((x) => x.camera).length
  const parts = [
    { label: 'Training abgeschlossen', xp: sets.length ? XP.workout : 0 },
    { label: `${sets.length} Sätze`, xp: sets.length * XP.set },
    { label: 'Bewegtes Gewicht', xp: Math.floor(volume / 100) * XP.volume },
    { label: `${records} ${records === 1 ? 'Rekord' : 'Rekorde'}`, xp: records * XP.record },
    { label: 'Mit Kamera bestätigt', xp: camera * XP.cameraSet },
  ].filter((p) => p.xp > 0)
  return { total: parts.reduce((a, p) => a + p.xp, 0), parts }
}

export function totalXp(sessions: Session[]): number {
  const counts = recordCounts(sessions)
  return sessions.filter((s) => s.endedAt).reduce((a, s) => a + xpForSession(s, [], counts.get(s.id) ?? 0).total, 0)
}

/** XP needed to go from level n to n+1 (grows gently). */
export function xpToNext(level: number): number {
  return Math.round(150 + (level - 1) * 75)
}

export function levelFromXp(xp: number): { level: number; into: number; need: number } {
  let level = 1
  let rest = xp
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level)
    level++
  }
  return { level, into: rest, need: xpToNext(level) }
}
