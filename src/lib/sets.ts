import type { Exercise, SetLog } from './types'

/** One logged set as short text: "8×60", "10 +5 kg" (bodyweight with vest), "45s" or "12". */
export function setText(s: SetLog, ex?: Exercise): string {
  if (s.seconds) return `${s.seconds}s`
  if (!s.weightKg) return String(s.reps)
  return ex?.load === 'bodyweight' ? `${s.reps} +${s.weightKg} kg` : `${s.reps}×${s.weightKg}`
}
