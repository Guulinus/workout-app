// Physique scan: measures the body outline (segmentation mask) at points given by the
// pose landmarks. From that come widths, estimated girths, proportions and left/right
// symmetry. It measures size and shape, not muscle vs fat; the ratings are reference
// values relative to your height.
import type { Region } from '@/features/progress/stats'
import type { Sex } from '@/lib/types'
import type { StationId } from './strengthTest'

export interface Mask {
  data: ArrayLike<number>
  w: number
  h: number
}

export interface Pt {
  x: number
  y: number
  visibility?: number
}

const inside = (m: Mask, x: number, y: number) => {
  const xi = Math.round(x)
  const yi = Math.round(y)
  return xi >= 0 && yi >= 0 && xi < m.w && yi < m.h && m.data[yi * m.w + xi] > 0.5
}

/** Width of the horizontal run of body pixels at row y that contains (or is closest to) x. */
export function runAt(m: Mask, y: number, x: number): number {
  let cx = Math.round(x)
  if (!inside(m, cx, y)) {
    let found = false
    for (let d = 1; d < m.w * 0.06 && !found; d++) {
      if (inside(m, cx - d, y)) {
        cx -= d
        found = true
      } else if (inside(m, cx + d, y)) {
        cx += d
        found = true
      }
    }
    if (!found) return 0
  }
  let a = cx
  let b = cx
  while (inside(m, a - 1, y)) a--
  while (inside(m, b + 1, y)) b++
  return b - a + 1
}

/** Width of the body across a limb, perpendicular to the segment p→q, at fraction f. */
export function limbWidth(m: Mask, p: Pt, q: Pt, f: number, maxLen: number): number {
  const x = p.x + (q.x - p.x) * f
  const y = p.y + (q.y - p.y) * f
  const len = Math.hypot(q.x - p.x, q.y - p.y) || 1
  const nx = -(q.y - p.y) / len
  const ny = (q.x - p.x) / len
  if (!inside(m, x, y)) return 0
  let a = 0
  let b = 0
  while (a < maxLen && inside(m, x + nx * (a + 1), y + ny * (a + 1))) a++
  while (b < maxLen && inside(m, x - nx * (b + 1), y - ny * (b + 1))) b++
  return a + b + 1
}

const LM = { nose: 0, lShoulder: 11, rShoulder: 12, lElbow: 13, rElbow: 14, lWrist: 15, rWrist: 16, lHip: 23, rHip: 24, lKnee: 25, rKnee: 26, lAnkle: 27, rAnkle: 28, lHeel: 29, rHeel: 30, lFoot: 31, rFoot: 32 }

/** Landmarks from normalized (0..1) to pixels. */
const px = (lm: Pt[], m: Mask) => lm.map((l) => ({ x: l.x * m.w, y: l.y * m.h, visibility: l.visibility }))

function frame(m: Mask, p: Pt[]) {
  const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const sh = mid(p[LM.lShoulder], p[LM.rShoulder])
  const hip = mid(p[LM.lHip], p[LM.rHip])
  const torso = Math.max(10, Math.hypot(sh.x - hip.x, sh.y - hip.y))
  // top of the head: first body row above the nose
  let top = Math.max(0, Math.round(p[LM.nose].y - torso))
  for (let y = 0; y < p[LM.nose].y; y++) {
    if (runAt(m, y, p[LM.nose].x) > 0) {
      top = y
      break
    }
  }
  const bottom = Math.max(...[LM.lAnkle, LM.rAnkle, LM.lHeel, LM.rHeel, LM.lFoot, LM.rFoot].map((i) => p[i]?.y ?? 0))
  return { sh, hip, torso, top, H: Math.max(10, bottom - top) }
}

function rangeExtreme(m: Mask, y0: number, y1: number, x: number, pick: 'min' | 'max'): number {
  let best = pick === 'min' ? Infinity : 0
  for (let y = Math.round(y0); y <= Math.round(y1); y += 2) {
    const w = runAt(m, y, x)
    if (w <= 0) continue
    best = pick === 'min' ? Math.min(best, w) : Math.max(best, w)
  }
  return Number.isFinite(best) ? best : 0
}

const LIMB_WARNING = 'Ein Arm oder Bein war vor dem Körper. Arme leicht seitlich weg, Beine etwas auseinander.'

export interface FrontMeasure {
  heightPx: number
  shoulders: number
  chest: number
  waist: number
  hips: number
  armL: number
  armR: number
  forearmL: number
  forearmR: number
  thighL: number
  thighR: number
  calfL: number
  calfR: number
  warnings: string[]
}

/** Front (or back) photo, standing upright with arms slightly away from the body. */
export function measureFront(m: Mask, lmNorm: Pt[]): FrontMeasure {
  const p = px(lmNorm, m)
  const f = frame(m, p)
  const T = f.torso
  const warnings: string[] = []
  const shoulders = runAt(m, f.sh.y + 0.12 * T, f.sh.x)
  const chest = runAt(m, f.sh.y + 0.35 * T, f.sh.x)
  const waist = rangeExtreme(m, f.sh.y + 0.6 * T, f.hip.y - 0.05 * T, f.sh.x, 'min')
  const hips = rangeExtreme(m, f.hip.y - 0.05 * T, f.hip.y + 0.2 * T, f.hip.x, 'max')
  const lim = T * 0.45
  const arm = (s: number, e: number) => limbWidth(m, p[s], p[e], 0.5, lim)
  const res: FrontMeasure = {
    heightPx: f.H,
    shoulders,
    chest,
    waist,
    hips,
    armL: arm(LM.lShoulder, LM.lElbow),
    armR: arm(LM.rShoulder, LM.rElbow),
    forearmL: limbWidth(m, p[LM.lElbow], p[LM.lWrist], 0.3, lim),
    forearmR: limbWidth(m, p[LM.rElbow], p[LM.rWrist], 0.3, lim),
    thighL: limbWidth(m, p[LM.lHip], p[LM.lKnee], 0.35, T * 0.6),
    thighR: limbWidth(m, p[LM.rHip], p[LM.rKnee], 0.35, T * 0.6),
    calfL: limbWidth(m, p[LM.lKnee], p[LM.lAnkle], 0.3, lim),
    calfR: limbWidth(m, p[LM.rKnee], p[LM.rAnkle], 0.3, lim),
    warnings,
  }
  // a limb in front of the body measures the body behind it: drop implausible widths
  const cap = (keys: (keyof FrontMeasure)[], max: number) => {
    for (const k of keys) {
      if ((res[k] as number) > max) {
        ;(res[k] as number) = 0
        if (!warnings.includes(LIMB_WARNING)) warnings.push(LIMB_WARNING)
      }
    }
  }
  cap(['armL', 'armR'], shoulders * 0.45)
  cap(['forearmL', 'forearmR'], shoulders * 0.35)
  cap(['calfL', 'calfR'], hips * 0.45)
  // arms touching the waist make the waist look too wide
  if (waist > 0 && waist > shoulders * 0.92) warnings.push('Arme liegen am Körper an. Halte sie etwas weg vom Körper (A-Haltung).')
  if (Math.max(res.thighL, res.thighR) > hips * 0.62) warnings.push('Die Beine berühren sich. Stell die Füsse etwas weiter auseinander.')
  return res
}

export interface SideMeasure {
  heightPx: number
  chestDepth: number
  waistDepth: number
  gluteDepth: number
}

/** Side photo: standing sideways, arms relaxed. */
export function measureSide(m: Mask, lmNorm: Pt[]): SideMeasure {
  const p = px(lmNorm, m)
  const f = frame(m, p)
  const T = f.torso
  const x = (f.sh.x + f.hip.x) / 2
  return {
    heightPx: f.H,
    chestDepth: rangeExtreme(m, f.sh.y + 0.2 * T, f.sh.y + 0.4 * T, x, 'max'),
    waistDepth: rangeExtreme(m, f.sh.y + 0.6 * T, f.hip.y - 0.05 * T, x, 'min'),
    gluteDepth: rangeExtreme(m, f.hip.y - 0.05 * T, f.hip.y + 0.25 * T, f.hip.x, 'max'),
  }
}

/** Ellipse circumference (Ramanujan) from width and depth. */
export function ellipse(width: number, depth: number): number {
  const a = width / 2
  const b = depth / 2
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)))
}

// ---------------------------------------------------------------------------
export type Area = 'shoulders' | 'chest' | 'back' | 'arms' | 'forearms' | 'thighs' | 'calves' | 'glutes' | 'vtaper'

export const AREA_DE: Record<Area, string> = {
  shoulders: 'Schultern',
  chest: 'Brust',
  back: 'Rücken (Breite)',
  arms: 'Oberarme',
  forearms: 'Unterarme',
  thighs: 'Oberschenkel',
  calves: 'Waden',
  glutes: 'Po',
  vtaper: 'V-Form (Schulter zu Taille)',
}

/** [below average, average, good, great] as fraction of body height (V-taper as ratio). */
const REF: Record<Sex, Record<Area, [number, number, number, number]>> = {
  male: {
    shoulders: [0.245, 0.265, 0.285, 0.3],
    chest: [0.12, 0.135, 0.15, 0.165],
    back: [0.185, 0.2, 0.215, 0.23],
    arms: [0.16, 0.175, 0.2, 0.22],
    forearms: [0.145, 0.155, 0.17, 0.18],
    thighs: [0.29, 0.31, 0.335, 0.36],
    calves: [0.2, 0.21, 0.225, 0.24],
    glutes: [0.13, 0.14, 0.15, 0.16],
    vtaper: [1.25, 1.35, 1.5, 1.62],
  },
  female: {
    shoulders: [0.23, 0.245, 0.26, 0.275],
    chest: [0.12, 0.13, 0.14, 0.15],
    back: [0.175, 0.185, 0.195, 0.205],
    arms: [0.15, 0.165, 0.18, 0.195],
    forearms: [0.13, 0.14, 0.155, 0.165],
    thighs: [0.31, 0.33, 0.355, 0.38],
    calves: [0.195, 0.205, 0.22, 0.235],
    glutes: [0.14, 0.15, 0.165, 0.18],
    vtaper: [1.15, 1.25, 1.35, 1.45],
  },
}

export const LEVEL_DE = ['', 'Ausbaufähig', 'Unter dem Schnitt', 'Durchschnitt', 'Gut entwickelt', 'Stark entwickelt'] as const

export function levelOf(value: number, ref: [number, number, number, number]): number {
  if (value <= 0) return 0
  let lv = 1
  for (const t of ref) if (value >= t) lv++
  return lv
}

export interface ScanInput {
  front: FrontMeasure
  side?: SideMeasure
  back?: FrontMeasure
  heightCm: number
  sex: Sex
}

export interface ScanResult {
  /** estimated sizes in cm (widths, depths and girths) */
  cm: Record<string, number>
  levels: Partial<Record<Area, number>>
  findings: string[]
  /** weakest areas, used as training focus */
  priorities: Area[]
  warnings: string[]
}

const round1 = (x: number) => Math.round(x * 10) / 10

export function analyze(i: ScanInput): ScanResult {
  const k = i.heightCm / i.front.heightPx
  const f = i.front
  const cm: Record<string, number> = {
    shoulders: round1(f.shoulders * k),
    waistWidth: round1(f.waist * k),
    hipWidth: round1(f.hips * k),
    armL: round1(Math.PI * f.armL * k),
    armR: round1(Math.PI * f.armR * k),
    forearmL: round1(Math.PI * f.forearmL * k),
    forearmR: round1(Math.PI * f.forearmR * k),
    thighL: round1(Math.PI * f.thighL * k),
    thighR: round1(Math.PI * f.thighR * k),
    calfL: round1(Math.PI * f.calfL * k),
    calfR: round1(Math.PI * f.calfR * k),
  }
  if (i.side) {
    const ks = i.heightCm / i.side.heightPx
    cm.chestDepth = round1(i.side.chestDepth * ks)
    cm.waistDepth = round1(i.side.waistDepth * ks)
    cm.gluteDepth = round1(i.side.gluteDepth * ks)
    cm.waistGirth = round1(ellipse(cm.waistWidth, cm.waistDepth))
    cm.chestGirth = round1(ellipse(f.chest * k, cm.chestDepth))
  }
  if (i.back) {
    const kb = i.heightCm / i.back.heightPx
    cm.backWidth = round1(i.back.chest * kb)
  }

  const H = i.heightCm
  const ref = REF[i.sex]
  const avg = (a: number, b: number) => (a && b ? (a + b) / 2 : a || b)
  const levels: Partial<Record<Area, number>> = {
    shoulders: levelOf(cm.shoulders / H, ref.shoulders),
    arms: levelOf(avg(cm.armL, cm.armR) / H, ref.arms),
    forearms: levelOf(avg(cm.forearmL, cm.forearmR) / H, ref.forearms),
    thighs: levelOf(avg(cm.thighL, cm.thighR) / H, ref.thighs),
    calves: levelOf(avg(cm.calfL, cm.calfR) / H, ref.calves),
    vtaper: cm.waistWidth ? levelOf(cm.shoulders / cm.waistWidth, ref.vtaper) : 0,
  }
  if (cm.chestDepth) levels.chest = levelOf(cm.chestDepth / H, ref.chest)
  if (cm.gluteDepth) levels.glutes = levelOf(cm.gluteDepth / H, ref.glutes)
  if (cm.backWidth) levels.back = levelOf(cm.backWidth / H, ref.back)
  for (const key of Object.keys(levels) as Area[]) if (!levels[key]) delete levels[key]
  for (const key of Object.keys(cm)) if (!cm[key]) delete cm[key]

  // ---- balance ----
  const findings: string[] = []
  const pairs: [string, string, string][] = [['armL', 'armR', 'Oberarme'], ['forearmL', 'forearmR', 'Unterarme'], ['thighL', 'thighR', 'Oberschenkel'], ['calfL', 'calfR', 'Waden']]
  for (const [l, r, name] of pairs) {
    const a = cm[l]
    const b = cm[r]
    if (!a || !b) continue
    const diff = Math.abs(a - b) / Math.max(a, b)
    if (diff >= 0.06) findings.push(`${name}: die ${a < b ? 'linke' : 'rechte'} Seite ist etwa ${Math.round(diff * 100)} % schmaler. Mehr einseitige Übungen und mit der schwächeren Seite beginnen.`)
  }
  const upper = [levels.shoulders, levels.arms, levels.chest, levels.back].filter((x): x is number => !!x)
  const lower = [levels.thighs, levels.calves, levels.glutes].filter((x): x is number => !!x)
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  if (upper.length && lower.length) {
    const d = mean(upper) - mean(lower)
    if (d >= 1) findings.push('Der Oberkörper ist weiter entwickelt als die Beine. Mehr Kniebeugen, Ausfallschritte und Hüftübungen bringen das ins Gleichgewicht.')
    if (d <= -1) findings.push('Die Beine sind weiter entwickelt als der Oberkörper. Mehr Drücken und Ziehen für Brust, Rücken und Schultern.')
  }
  if (levels.vtaper && levels.vtaper <= 2) findings.push('Die V-Form ist noch schwach: breitere Schultern und ein breiterer Rücken (seitliches Heben, Klimmzüge, Rudern) machen den grössten Unterschied.')
  if (cm.waistGirth && cm.waistGirth / H > 0.5) findings.push(`Der Bauchumfang liegt bei etwa ${Math.round(cm.waistGirth)} cm, also über der Hälfte deiner Grösse. Hier hilft die Ernährung mehr als zusätzliches Training.`)

  const ranked = (Object.entries(levels) as [Area, number][]).filter(([a]) => a !== 'vtaper').sort((a, b) => a[1] - b[1])
  const lowest = ranked[0]?.[1] ?? 0
  const priorities = ranked.filter(([, lv]) => lv <= Math.min(3, lowest + 0)).slice(0, 2).map(([a]) => a)
  if (!findings.length) findings.push('Gut ausbalanciert: keine grossen Unterschiede zwischen links und rechts oder Ober- und Unterkörper.')

  return { cm, levels, findings, priorities, warnings: [...f.warnings, ...(i.back?.warnings ?? [])] }
}

/** Colour values for the body map (1–5 per region). */
export function regionLevels(levels: Partial<Record<Area, number>>): Partial<Record<Region, number>> {
  const r: Partial<Record<Region, number>> = {}
  const set = (keys: Region[], v?: number) => v && keys.forEach((k) => (r[k] = v))
  set(['shoulders', 'traps'], levels.shoulders)
  set(['chest'], levels.chest ?? levels.shoulders)
  set(['lats', 'middleback'], levels.back ?? levels.vtaper)
  set(['biceps', 'triceps'], levels.arms)
  set(['forearms'], levels.forearms)
  set(['quads', 'hamstrings', 'adductors'], levels.thighs)
  set(['calves'], levels.calves)
  set(['glutes'], levels.glutes ?? levels.thighs)
  return r
}

/** Training focus (strength test stations) for the weakest areas. */
export function focusFromAreas(areas: Area[]): StationId[] {
  const map: Record<Area, StationId> = { shoulders: 'shoulders', chest: 'push', back: 'pull', arms: 'pull', forearms: 'pull', thighs: 'legs', calves: 'legs', glutes: 'legs', vtaper: 'pull' }
  return [...new Set(areas.map((a) => map[a]))]
}
