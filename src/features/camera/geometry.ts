// Pose geometry helpers. Landmarks are normalized (0..1) image coordinates from MediaPipe Pose.

export interface Landmark {
  x: number
  y: number
  z?: number
  visibility?: number
}

/** MediaPipe Pose landmark indices */
export const P = {
  nose: 0,
  lShoulder: 11,
  rShoulder: 12,
  lElbow: 13,
  rElbow: 14,
  lWrist: 15,
  rWrist: 16,
  lHip: 23,
  rHip: 24,
  lKnee: 25,
  rKnee: 26,
  lAnkle: 27,
  rAnkle: 28,
} as const

/** Lines of the skeleton overlay */
export const BONES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
  [27, 31], [28, 32], [15, 19], [16, 20],
]

/** Angle ABC in degrees (at point B). Uses the image aspect ratio for correct geometry. */
export function angle(a: Landmark, b: Landmark, c: Landmark, aspect = 1): number {
  const abx = (a.x - b.x) * aspect
  const aby = a.y - b.y
  const cbx = (c.x - b.x) * aspect
  const cby = c.y - b.y
  const dot = abx * cbx + aby * cby
  const m = Math.hypot(abx, aby) * Math.hypot(cbx, cby)
  if (m === 0) return 180
  return (Math.acos(Math.max(-1, Math.min(1, dot / m))) * 180) / Math.PI
}

export const vis = (l?: Landmark) => l?.visibility ?? 1

/** Pick the body side (left or right) the camera sees better. */
export function bestSide(lm: Landmark[]): 'l' | 'r' {
  const l = vis(lm[P.lShoulder]) + vis(lm[P.lElbow]) + vis(lm[P.lHip]) + vis(lm[P.lKnee])
  const r = vis(lm[P.rShoulder]) + vis(lm[P.rElbow]) + vis(lm[P.rHip]) + vis(lm[P.rKnee])
  return l >= r ? 'l' : 'r'
}

/**
 * Keeps the chosen body side until the other side is clearly better for a while.
 * Switching sides mid-rep changes every angle at once and used to create fake reps.
 */
export class SideTracker {
  private cur: 'l' | 'r' | null = null
  private other = 0
  pick(lm: Landmark[]): 'l' | 'r' {
    const l = vis(lm[P.lShoulder]) + vis(lm[P.lElbow]) + vis(lm[P.lHip]) + vis(lm[P.lKnee])
    const r = vis(lm[P.rShoulder]) + vis(lm[P.rElbow]) + vis(lm[P.rHip]) + vis(lm[P.rKnee])
    const best = l >= r ? 'l' : 'r'
    if (!this.cur) return (this.cur = best)
    if (best !== this.cur && Math.abs(l - r) > 0.6) {
      if (++this.other >= 10) {
        this.cur = best
        this.other = 0
      }
    } else this.other = 0
    return this.cur
  }
}

export function side(lm: Landmark[], s: 'l' | 'r') {
  return s === 'l'
    ? { shoulder: lm[P.lShoulder], elbow: lm[P.lElbow], wrist: lm[P.lWrist], hip: lm[P.lHip], knee: lm[P.lKnee], ankle: lm[P.lAnkle] }
    : { shoulder: lm[P.rShoulder], elbow: lm[P.rElbow], wrist: lm[P.rWrist], hip: lm[P.rHip], knee: lm[P.rKnee], ankle: lm[P.rAnkle] }
}

/**
 * How far the hip deviates from the straight shoulder–ankle line, as a fraction of body length.
 * Positive = hip below the line (sagging, in image coordinates y grows downward), negative = piking.
 */
export function hipDeviation(shoulder: Landmark, hip: Landmark, ankle: Landmark, aspect = 1): number {
  const dx = (ankle.x - shoulder.x) * aspect
  const dy = ankle.y - shoulder.y
  const len = Math.hypot(dx, dy)
  if (len === 0) return 0
  // signed distance of hip from the line, normalized
  const cross = (dx * (hip.y - shoulder.y) - dy * (hip.x - shoulder.x) * aspect) / len
  // make "below the line" positive regardless of facing direction
  return (dx >= 0 ? cross : -cross) / len
}

/** Angle of the segment from vertical, in degrees (0 = upright). */
export function fromVertical(top: Landmark, bottom: Landmark, aspect = 1): number {
  const dx = (top.x - bottom.x) * aspect
  const dy = bottom.y - top.y
  return Math.abs((Math.atan2(dx, dy) * 180) / Math.PI)
}

/** Angle of the segment from horizontal, in degrees (0 = lying flat). */
export function fromHorizontal(a: Landmark, b: Landmark, aspect = 1): number {
  const dx = Math.abs((b.x - a.x) * aspect)
  const dy = Math.abs(b.y - a.y)
  return (Math.atan2(dy, dx) * 180) / Math.PI
}

export function visible(lm: Landmark[] | undefined, idx: number[], min = 0.5): boolean {
  return !!lm && idx.every((i) => vis(lm[i]) >= min)
}
