// Adaptive targets: instead of trusting a formula forever, learn your real daily
// expenditure from what you ate and how your weight moved (like MacroFactor).
//
//   expenditure = average intake − weight change × 7700 kcal per kg
//
// With few data the formula still counts a lot; the more complete days you log,
// the more your own numbers decide.
import { goalKcal, macrosFor, tdee, type MacroTargets } from '@/lib/tdee'
import type { Profile, WeightEntry } from '@/lib/types'

const KCAL_PER_KG = 7700
const DAY = 86_400_000

export interface CoachResult {
  /** expenditure from the formula (height, weight, age, activity) */
  formula: number
  /** your estimated real expenditure */
  expenditure: number
  /** 'data' when your own log decides most of it */
  source: 'formula' | 'mixed' | 'data'
  loggedDays: number
  avgIntake?: number
  /** kg per week, negative = losing */
  trendPerWeek?: number
  targets: MacroTargets
}

const dayMs = (d: string) => new Date(`${d}T12:00:00`).getTime()

/** Weight change per day by least squares over the entries (kg/day). */
export function weightSlope(entries: Pick<WeightEntry, 'date' | 'kg'>[]): number | undefined {
  if (entries.length < 3) return undefined
  const xs = entries.map((e) => dayMs(e.date) / DAY)
  const span = Math.max(...xs) - Math.min(...xs)
  if (span < 9) return undefined
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length
  const my = entries.reduce((a, e) => a + e.kg, 0) / entries.length
  let num = 0
  let den = 0
  entries.forEach((e, i) => {
    num += (xs[i] - mx) * (e.kg - my)
    den += (xs[i] - mx) ** 2
  })
  return den ? num / den : undefined
}

/**
 * @param intake kcal per day (YYYY-MM-DD → kcal), only days you logged
 * @param weights your weigh-ins
 */
export function coach(profile: Profile, intake: Map<string, number>, weights: Pick<WeightEntry, 'date' | 'kg'>[], today: string, windowDays = 28): CoachResult {
  const formula = tdee(profile)
  const end = dayMs(today)
  const from = end - windowDays * DAY
  // a day counts when it looks complete (very low days are usually forgotten meals)
  const days = [...intake.entries()].filter(([d, k]) => dayMs(d) >= from && dayMs(d) < end && k >= Math.max(900, formula * 0.45))
  const inWindow = weights.filter((x) => dayMs(x.date) >= from - 3 * DAY && dayMs(x.date) <= end)
  // typos and old entries (e.g. 60 kg between 80 kg weigh-ins) would bend the trend: drop entries far from the median
  const sorted = inWindow.map((x) => x.kg).sort((a, b) => a - b)
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0
  const w = inWindow.filter((x) => Math.abs(x.kg - median) <= median * 0.05)
  const slope = weightSlope(w)
  const loggedDays = days.length
  if (loggedDays < 10 || slope === undefined) {
    return { formula, expenditure: formula, source: 'formula', loggedDays, targets: macrosFor(goalKcal(formula, profile.goal), profile), trendPerWeek: slope !== undefined ? slope * 7 : undefined }
  }
  const avgIntake = days.reduce((a, [, k]) => a + k, 0) / loggedDays
  const measured = avgIntake - slope * KCAL_PER_KG
  // trust grows with logged days (full at 3 weeks); never more than ±35 % from the formula
  const trust = Math.min(1, loggedDays / 21)
  const blended = trust * measured + (1 - trust) * formula
  const expenditure = Math.round(Math.max(formula * 0.65, Math.min(formula * 1.35, blended)) / 10) * 10
  return {
    formula,
    expenditure,
    source: trust >= 0.9 ? 'data' : 'mixed',
    loggedDays,
    avgIntake: Math.round(avgIntake),
    trendPerWeek: Math.round(slope * 7 * 100) / 100,
    targets: macrosFor(goalKcal(expenditure, profile.goal), profile),
  }
}
