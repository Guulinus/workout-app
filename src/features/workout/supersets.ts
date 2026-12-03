import { uid } from '@/lib/id'
import type { Session, SessionExercise, WorkoutTemplate } from '@/lib/types'

/** Indices of the exercises in the same superset as i (just [i] when it is on its own). */
export function groupOf(list: SessionExercise[], i: number): number[] {
  const g = list[i]?.group
  if (!g) return [i]
  const m = list.map((e, j) => (e.group === g ? j : -1)).filter((j) => j >= 0)
  return m.length > 1 ? m : [i]
}

const open = (e: SessionExercise | undefined) => !!e && e.sets.some((s) => !s.done)

/**
 * Where to go after a set of exercise i was ticked (the list already has it ticked).
 * Superset: on to the partner without rest; rest once the round is complete.
 * null: the workout's last set is done.
 */
export function afterSet(list: SessionExercise[], i: number): { next: number; rest: boolean } | null {
  const members = groupOf(list, i)
  const last = members[members.length - 1]
  if (members.length > 1) {
    const pos = members.indexOf(i)
    const order = [...members.slice(pos + 1), ...members.slice(0, pos + 1)]
    const next = order.find((j) => open(list[j]))
    if (next !== undefined) return { next, rest: next <= i }
  } else if (open(list[i])) return { next: i, rest: true }
  return last >= list.length - 1 ? null : { next: last + 1, rest: true }
}

/** Join exercise i and the one after it into one superset (merging existing ones). */
export function linkNext(list: SessionExercise[], i: number): SessionExercise[] {
  const a = list[i]
  const b = list[i + 1]
  if (!a || !b) return list
  const id = a.group ?? b.group ?? uid()
  const old = new Set([a.group, b.group].filter(Boolean))
  return list.map((e, j) => (j === i || j === i + 1 || (e.group && old.has(e.group)) ? { ...e, group: id } : e))
}

/** Split the superset that exercise i belongs to. */
export function unlink(list: SessionExercise[], i: number): SessionExercise[] {
  const g = list[i]?.group
  return g ? list.map((e) => (e.group === g ? { ...e, group: undefined } : e)) : list
}

/** A template from a workout: the exercises, their set count, supersets and notes. */
export function templateFrom(s: Session, name: string): WorkoutTemplate {
  return {
    id: uid(),
    name: name.trim() || s.dayName,
    created: Date.now(),
    exercises: s.exercises.map((e) => ({
      exerciseId: e.exerciseId,
      // as many sets as you did, with the weight you used (your next workout's numbers win)
      target: { ...e.target, sets: Math.max(1, e.sets.length), weightKg: [...e.sets].reverse().find((x) => x.done && x.weightKg)?.weightKg ?? e.target.weightKg },
      group: groupOf(s.exercises, s.exercises.indexOf(e)).length > 1 ? e.group : undefined,
      myNote: e.myNote || undefined,
    })),
  }
}
