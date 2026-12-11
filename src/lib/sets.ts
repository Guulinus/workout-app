import type { Exercise, SetLog } from './types'

/** One logged set as short text: "8×60", "10 +5 kg" (bodyweight with vest), "45s" or "12". */
export function setText(s: SetLog, ex?: Exercise): string {
  if (s.seconds) return `${s.seconds}s`
  if (!s.weightKg) return String(s.reps)
  return ex?.load === 'bodyweight' ? `${s.reps} +${s.weightKg} kg` : `${s.reps}×${s.weightKg}`
}

/** Values of a finished set that an open set should take over; undefined when nothing changes. */
export function carryForward(done: SetLog, open: SetLog): Partial<SetLog> | undefined {
  const patch: Partial<SetLog> = {}
  if (done.weightKg !== open.weightKg) patch.weightKg = done.weightKg
  if (done.seconds !== undefined && done.seconds !== open.seconds) patch.seconds = done.seconds
  else if (done.seconds === undefined && done.reps > 0 && done.reps !== open.reps) patch.reps = done.reps
  return Object.keys(patch).length ? patch : undefined
}
