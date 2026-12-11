import type { Exercise, Feedback, Pattern, Plan, PlanExercise, SetLog } from '@/lib/types'

export interface ProgressResult {
  next: PlanExercise
  /** Replace the exercise with a harder/easier ladder variant */
  swapTo?: string
  message?: string
}

const LOWER: Pattern[] = ['squat', 'hinge', 'lunge', 'legs_iso', 'calves']

/** Smallest sensible weight jump for this exercise (kg). */
export function increment(ex: Exercise, pattern?: Pattern): number {
  const lower = pattern ? LOWER.includes(pattern) : false
  if (ex.requires.includes('barbell')) return lower ? 5 : 2.5
  if (ex.requires.includes('kettlebell')) return 4
  if (ex.requires.includes('dumbbell')) return lower ? 2 : 1
  if (ex.requires.includes('machine') || ex.requires.includes('cable')) return lower ? 5 : 2.5
  return 1
}

const round = (kg: number, step = 0.5) => Math.round(kg / step) * step

/**
 * Double progression:
 * - all sets reach the top of the rep range (and it did not feel too hard) → more weight / harder variant
 * - clearly failing the bottom of the range and it felt too hard → step back
 * - otherwise: same load, aim for one more rep next time
 */
export function progressExercise(target: PlanExercise, ex: Exercise, sets: SetLog[], feedback: Feedback = 'right'): ProgressResult {
  const done = sets.filter((s) => s.done)
  if (done.length === 0) return { next: target }
  const easy = feedback === 'easy'
  const hard = feedback === 'hard'

  // ----- time based (planks etc.) -----
  if (ex.load === 'time') {
    const goal = target.seconds ?? 30
    const allTop = done.length >= target.sets && done.every((s) => (s.seconds ?? 0) >= goal)
    if (allTop && !hard) {
      if (goal >= 90 && ex.harder) return { next: { ...target, seconds: 30 }, swapTo: ex.harder, message: 'Nächste Stufe freigeschaltet' }
      const add = easy ? 10 : 5
      return { next: { ...target, seconds: Math.min(120, goal + add) }, message: `+${add} Sek.` }
    }
    if (hard && done.some((s) => (s.seconds ?? 0) < goal * 0.7)) return { next: { ...target, seconds: Math.max(15, goal - 5) } }
    return { next: target }
  }

  const reps = done.map((s) => s.reps)
  const allTop = done.length >= target.sets && reps.every((r) => r >= target.repMax)
  const failing = reps.filter((r) => r < target.repMin).length >= Math.ceil(done.length / 2)

  // ----- bodyweight: climb the ladder -----
  if (ex.load === 'bodyweight') {
    // with a weight vest or belt: progress the extra weight instead of the variant
    const extra = Math.max(0, ...done.map((s) => s.weightKg ?? 0))
    if (extra > 0) {
      if (allTop && !hard) {
        const inc = easy ? 5 : 2.5
        return { next: { ...target, weightKg: round(extra + inc) }, message: `+${inc} kg Zusatzgewicht` }
      }
      if (failing && hard) return { next: { ...target, weightKg: extra > 2.5 ? round(extra - 2.5) : undefined }, message: 'Weniger Zusatzgewicht' }
      return { next: { ...target, weightKg: extra } }
    }
    if (target.weightKg) return { next: { ...target, weightKg: undefined } }
    if (allTop && !hard) {
      if (ex.harder) return { next: { ...target, repMin: target.repMin, repMax: target.repMax }, swapTo: ex.harder, message: 'Stark! Nächste Stufe freigeschaltet' }
      const repMax = Math.min(30, target.repMax + 2)
      return { next: { ...target, repMin: Math.min(repMax - 2, target.repMin + 1), repMax }, message: 'Mehr Wiederholungen' }
    }
    if (failing && hard) {
      const avg = reps.reduce((a, b) => a + b, 0) / reps.length
      if (ex.easier && avg < target.repMin - 2) return { next: target, swapTo: ex.easier, message: 'Leichtere Variante, damit die Form stimmt' }
    }
    return { next: target }
  }

  // ----- weighted -----
  const used = Math.max(...done.map((s) => s.weightKg ?? 0), target.weightKg ?? 0)
  if (allTop && !hard) {
    const inc = increment(ex, target.pattern) * (easy ? 2 : 1)
    return { next: { ...target, weightKg: round(used + inc) }, message: `+${inc} kg` }
  }
  if (failing && hard && used > 0) {
    return { next: { ...target, weightKg: round(used * 0.9) }, message: 'Gewicht leicht reduziert' }
  }
  return { next: { ...target, weightKg: used || target.weightKg } }
}

/** Targets for today, adjusted for deload week and readiness. */
export function adjustForDay(target: PlanExercise, opts: { deload: boolean; readiness?: number }): PlanExercise {
  let t = { ...target }
  if (opts.deload) {
    t = { ...t, sets: Math.max(1, Math.round(t.sets * 0.6)), weightKg: t.weightKg ? round(t.weightKg * 0.9) : undefined }
  }
  if (opts.readiness !== undefined && opts.readiness < 2.5) {
    t = { ...t, sets: Math.max(1, t.sets - 1) }
  }
  return t
}

/** Readiness 1..5 from a short check-in. */
export function readinessScore(sleep: number, energy: number, soreness: number): number {
  return Math.round(((sleep + energy + soreness) / 3) * 10) / 10
}

/**
 * After a session: move to the next day. Finishing the last day of the rotation
 * completes a training week. Returns `blockDone` when the deload week is finished.
 */
export function advancePlan(plan: Plan): { plan: Plan; blockDone: boolean } {
  const nextDay = (plan.nextDay + 1) % plan.days.length
  if (nextDay !== 0) return { plan: { ...plan, nextDay }, blockDone: false }
  const week = plan.week + 1
  return { plan: { ...plan, nextDay, week }, blockDone: week > plan.blockLength }
}

/** Estimated 1RM (Epley). */
export function oneRepMax(weight: number, reps: number): number {
  if (reps <= 1) return weight
  return Math.round(weight * (1 + reps / 30) * 10) / 10
}

/**
 * Stuck on an exercise? True when the best set of the last four sessions did not beat
 * the one four sessions ago. `history` = done sets per session, oldest first.
 */
export function isPlateau(history: SetLog[][]): boolean {
  const best = history
    .map((sets) => Math.max(0, ...sets.filter((s) => s.done && s.weightKg).map((s) => oneRepMax(s.weightKg!, Math.min(12, s.reps)))))
    .filter((v) => v > 0)
  if (best.length < 4) return false
  const last = best.slice(-4)
  // only when you kept trying the same load (not right after stepping back)
  const top = history.slice(-4).map((sets) => Math.max(0, ...sets.filter((s) => s.done).map((s) => s.weightKg ?? 0)))
  if (top.some((w) => w < top[0] * 0.97)) return false
  return Math.max(...last.slice(1)) <= last[0] * 1.005
}

/**
 * Warm-up sets before the first heavy lift, e.g. 10 × bar, 5 × 50 %, 3 × 70 %, 1 × 85 %.
 * Light weights (under 30 kg) need none, the first working set is warm-up enough.
 */
export function warmupSets(workKg: number, barbell: boolean, step = 2.5): { reps: number; kg: number }[] {
  if (!workKg || workKg < 30) return []
  const r = (kg: number) => Math.max(barbell ? 20 : step, Math.round(kg / step) * step)
  const plan = barbell
    ? [{ reps: 10, kg: 20 }, { reps: 5, kg: r(workKg * 0.5) }, { reps: 3, kg: r(workKg * 0.7) }, { reps: 1, kg: r(workKg * 0.85) }]
    : [{ reps: 8, kg: r(workKg * 0.5) }, { reps: 4, kg: r(workKg * 0.75) }]
  // drop steps that are not lighter than the next one
  return plan.filter((s, i, a) => s.kg < workKg && (i === 0 || s.kg > a[i - 1].kg))
}
