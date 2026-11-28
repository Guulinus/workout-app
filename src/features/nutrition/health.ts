import type { Food } from '@/lib/types'

/**
 * Additives that are often discussed critically (e.g. azo dyes, nitrites, sulfites,
 * phosphates, some sweeteners). "Umstritten" = debated, not "dangerous".
 */
export const CONTROVERSIAL_ADDITIVES: Record<string, string> = {
  e102: 'Tartrazin (Azofarbstoff)',
  e104: 'Chinolingelb',
  e110: 'Gelborange S (Azofarbstoff)',
  e122: 'Azorubin (Azofarbstoff)',
  e124: 'Cochenillerot A (Azofarbstoff)',
  e129: 'Allurarot (Azofarbstoff)',
  e150c: 'Ammoniak-Zuckerkulör',
  e150d: 'Ammoniumsulfit-Zuckerkulör',
  e171: 'Titandioxid',
  e211: 'Natriumbenzoat',
  e220: 'Schwefeldioxid (Sulfit)',
  e221: 'Natriumsulfit',
  e223: 'Natriummetabisulfit',
  e224: 'Kaliummetabisulfit',
  e249: 'Kaliumnitrit',
  e250: 'Natriumnitrit',
  e251: 'Natriumnitrat',
  e252: 'Kaliumnitrat',
  e320: 'BHA',
  e321: 'BHT',
  e338: 'Phosphorsäure',
  e339: 'Natriumphosphat',
  e340: 'Kaliumphosphat',
  e341: 'Calciumphosphat',
  e407: 'Carrageen',
  e450: 'Diphosphate',
  e451: 'Triphosphate',
  e452: 'Polyphosphate',
  e466: 'Carboxymethylcellulose',
  e621: 'Mononatriumglutamat',
  e950: 'Acesulfam K',
  e951: 'Aspartam',
  e954: 'Saccharin',
  e955: 'Sucralose',
}

export interface HealthReport {
  score: number
  label: 'Ausgezeichnet' | 'Gut' | 'Mässig' | 'Schlecht'
  color: string
  good: string[]
  bad: string[]
  controversial: { code: string; name: string }[]
}

const NUTRI_BASE: Record<string, number> = { a: 90, b: 74, c: 55, d: 36, e: 20 }

/** Rough Nutri-Score-like estimate when the product has none (per 100 g). */
function estimateBase(f: Food): number {
  const n = f.per100
  let s = 70
  if (n.kcal > 400) s -= 15
  else if (n.kcal > 250) s -= 7
  if ((n.sugar ?? 0) > 22.5) s -= 20
  else if ((n.sugar ?? 0) > 10) s -= 10
  if ((n.satFat ?? 0) > 5) s -= 15
  else if ((n.satFat ?? 0) > 2) s -= 6
  if ((n.salt ?? 0) > 1.5) s -= 15
  else if ((n.salt ?? 0) > 0.6) s -= 6
  if ((n.fiber ?? 0) > 6) s += 10
  else if ((n.fiber ?? 0) > 3) s += 5
  if (n.protein > 15) s += 8
  return s
}

/**
 * Own 0–100 health score with reasons, built from Nutri-Score, processing level (NOVA),
 * nutrient levels and controversial additives.
 */
export function healthReport(f: Food): HealthReport {
  const good: string[] = []
  const bad: string[] = []
  const grade = f.nutriScore?.toLowerCase()
  let score = grade && NUTRI_BASE[grade] !== undefined ? NUTRI_BASE[grade] : estimateBase(f)
  if (grade && NUTRI_BASE[grade] !== undefined) (grade <= 'b' ? good : grade >= 'd' ? bad : good).push(`Nutri-Score ${grade.toUpperCase()}`)

  if (f.nova === 4) {
    score -= 15
    bad.push('Stark verarbeitet (NOVA 4)')
  } else if (f.nova === 3) {
    score -= 5
  } else if (f.nova === 1) {
    score += 5
    good.push('Unverarbeitet oder kaum verarbeitet')
  }

  const n = f.per100
  const levels = f.levels ?? {}
  const high = (k: keyof NonNullable<Food['levels']>, fallback: boolean) => levels[k] === 'high' || (levels[k] === undefined && fallback)
  if (high('sugars', (n.sugar ?? 0) > 22.5)) {
    score -= 5
    bad.push('Viel Zucker')
  }
  if (high('salt', (n.salt ?? 0) > 1.5)) {
    score -= 5
    bad.push('Viel Salz')
  }
  if (high('saturated-fat', (n.satFat ?? 0) > 5)) {
    score -= 5
    bad.push('Viele gesättigte Fette')
  }
  if (n.protein >= 10) good.push('Proteinreich')
  if ((n.fiber ?? 0) >= 6) good.push('Ballaststoffreich')
  if ((n.sugar ?? 99) <= 5 && n.carbs > 0) good.push('Wenig Zucker')

  const controversial = (f.additives ?? [])
    .map((a) => a.replace(/^en:/, '').toLowerCase())
    .filter((c) => CONTROVERSIAL_ADDITIVES[c])
    .map((c) => ({ code: c.toUpperCase(), name: CONTROVERSIAL_ADDITIVES[c] }))
  score -= Math.min(24, controversial.length * 8)
  if (controversial.length) bad.push(`${controversial.length} umstrittene${controversial.length === 1 ? 'r' : ''} Zusatzstoff${controversial.length === 1 ? '' : 'e'}`)

  score = Math.max(0, Math.min(100, Math.round(score)))
  const label = score >= 75 ? 'Ausgezeichnet' : score >= 50 ? 'Gut' : score >= 25 ? 'Mässig' : 'Schlecht'
  const color = score >= 75 ? '#30b35a' : score >= 50 ? '#8bc34a' : score >= 25 ? '#f5a623' : '#ff453a'
  return { score, label, color, good, bad, controversial }
}
