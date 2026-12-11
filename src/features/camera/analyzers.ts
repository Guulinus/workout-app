import type { Exercise, Pattern } from '@/lib/types'
import { AdaptiveCounter, Smoother, ThresholdCounter, type RepEvent } from './counter'
import { P, SideTracker, angle, fromHorizontal, fromVertical, hipDeviation, side, vis, visible, type Landmark } from './geometry'

export interface FaceBox {
  /** width of the face box relative to the image width */
  width: number
}

export interface FrameInput {
  t: number
  pose?: Landmark[]
  face?: FaceBox
  /** mean brightness 0..1 */
  luminance?: number
  /** image width / height */
  aspect: number
}

export const ISSUES: Record<string, string> = {
  depth: 'Tiefer runter',
  lockout: 'Oben ganz strecken',
  hips_sag: 'Hüfte nicht durchhängen lassen',
  hips_high: 'Po etwas tiefer',
  torso: 'Brust aufrecht halten',
  knees_in: 'Knie nach aussen drücken',
  partial: 'Volle Bewegung ausführen',
  tempo: 'Langsamer und kontrolliert',
  arms_up: 'Arme ganz nach oben',
  legs_wide: 'Beine weiter auseinander',
  situp_high: 'Oberkörper weiter aufrichten',
}

export interface RepResult {
  score: number
  issues: string[]
  /** estimated time of the deepest point of the rep (for the proof snapshot) */
  bottomT?: number
}

export type Status = 'searching' | 'calibrating' | 'ready'

export interface Output {
  status: Status
  rep?: RepResult
  /** short live hint, e.g. "Ganzer Körper ins Bild" */
  hint?: string
  /** landmark indices to highlight as wrong */
  bad?: number[]
  /** true while a hold (plank) is counted */
  holding?: boolean
  /** the last counted rep was taken back (it was the walk out of the picture) */
  undo?: boolean
}

export interface Summary {
  reps: number
  seconds: number
  score: number
  issues: Record<string, number>
  /** movements that looked like reps but were left out (setup, stopping) */
  ignored: number
}

interface RepRecord {
  t: number
  amp: number
  duration: number
  score: number
  issues: string[]
  bottomT?: number
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)] ?? 0
}

/** Points used to tell whether the person is moving around or holding still. */
const MOTION_POINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26]
/** Below this speed (torso lengths per second) the person counts as still. */
const STILL_SPEED = 0.35
/** How long you hold still in the start position before reps count. */
const SETTLE_MS = 500

/**
 * Base class. Besides counting it guards against movements that are not reps:
 * - Setup: reps only count after you held still in the start position for a moment
 *   (walking to your spot or lying down on the bench does not count).
 * - First rep: for body tracking the first movement must be confirmed by a second,
 *   similar one (positioning your elbows on the bench does not count).
 * - Stopping: a rep right before you leave the picture is taken back, and an odd
 *   last rep (much bigger, smaller or slower than the others) is left out at the end.
 */
export abstract class Analyzer {
  abstract readonly kind: 'reps' | 'hold'
  abstract readonly needs: 'pose' | 'face'
  seconds = 0
  protected issueCount: Record<string, number> = {}
  protected reps: RepRecord[] = []
  protected sides = new SideTracker()
  /** require a second, similar movement before the first one counts (only for free-form movements) */
  protected confirmFirst = false
  armed = false
  ignored = 0
  private pending: RepRecord | null = null
  private stillSince = 0
  private lostSince = 0
  private status: Status = 'searching'
  private searchSince = 0
  private undone: RepRecord | null = null
  private hist: { t: number; pts: (readonly [number, number] | null)[]; torso: number }[] = []

  get count() {
    return this.reps.length
  }

  /** Analyzer-specific logic. Call `step` from outside. */
  abstract process(f: FrameInput): Output

  step(f: FrameInput): Output {
    if (this.kind === 'hold') return this.process(f)
    this.track(f)
    const o = this.process(f)
    this.status = o.status
    // walking out of the picture (to stop the recording) right after a "rep": take it back.
    // Only when you are gone for a moment, a short tracking dropout must not cost a rep.
    if (o.status === 'searching') this.searchSince ||= f.t
    else this.searchSince = 0
    const last = this.reps[this.reps.length - 1]
    if (this.needs === 'pose' && this.searchSince && f.t - this.searchSince >= 700 && last && last !== this.undone && this.searchSince - last.t < 1500 && !o.rep) {
      this.reps.pop()
      this.undone = last
      this.ignored++
      o.undo = true
    }
    if (!this.armed && o.status !== 'searching' && this.needs === 'pose') o.hint = 'Startposition einnehmen und kurz ruhig halten'
    if (this.armed && this.pending && !o.hint) o.hint = undefined
    return o
  }

  /** Frames before the set starts (countdown): only used to detect the still start position. */
  observe(f: FrameInput) {
    if (this.kind === 'hold') return
    this.status = f.pose || f.face ? 'ready' : 'searching'
    if (this.needs === 'face') return
    this.track(f)
  }

  private track(f: FrameInput) {
    const t = f.t
    if (this.pending && t - this.pending.t > 8000) {
      // a first movement that was never repeated was part of the setup
      this.pending = null
      this.ignored++
    }
    if (this.needs === 'face') {
      // face tracking calibrates in the still top position, that is the settle phase
      this.armed = this.status === 'ready'
      return
    }
    const lm = f.pose
    if (!lm || this.status === 'searching') {
      this.lostSince ||= t
      if (t - this.lostSince > 2000) {
        this.armed = false
        this.stillSince = 0
      }
    } else this.lostSince = 0
    if (!lm) return

    const torso = Math.max(
      0.05,
      ...([[11, 23], [12, 24]] as const).filter(([a, b]) => vis(lm[a]) >= 0.5 && vis(lm[b]) >= 0.5).map(([a, b]) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y)),
    )
    const pts = MOTION_POINTS.map((i) => (vis(lm[i]) >= 0.5 ? ([lm[i].x, lm[i].y] as const) : null))
    this.hist.push({ t, pts, torso })
    while (this.hist.length > 2 && this.hist[1].t <= t - 250) this.hist.shift()
    if (this.armed) return
    const old = this.hist[0]
    const dt = t - old.t
    if (dt < 150) return
    let sum = 0
    let n = 0
    pts.forEach((p, k) => {
      const q = old.pts[k]
      if (p && q) {
        sum += Math.hypot(p[0] - q[0], p[1] - q[1])
        n++
      }
    })
    const speed = n >= 3 ? (sum / n / torso / dt) * 1000 : Infinity
    if (this.status !== 'searching' && speed < STILL_SPEED) {
      this.stillSince ||= t
      if (t - this.stillSince >= SETTLE_MS) this.armed = true
    } else this.stillSince = 0
  }

  protected finishRep(issues: string[], ev?: RepEvent): RepResult | undefined {
    const score = Math.max(40, 100 - issues.length * 25)
    const rec: RepRecord = { t: ev?.t ?? 0, amp: ev ? Math.abs(ev.peak - ev.start) : 0, duration: ev?.duration ?? 0, score, issues, bottomT: ev ? ev.t - ev.duration / 2 : undefined }
    if (!this.armed) {
      this.ignored++
      return undefined
    }
    if (this.confirmFirst && this.needs === 'pose' && !this.reps.length) {
      const p = this.pending
      if (!p) {
        this.pending = rec
        return undefined
      }
      if (!similar(p, rec)) {
        // keep the bigger movement as candidate: real reps are bigger than adjusting
        this.ignored++
        this.pending = p.amp > rec.amp ? p : rec
        return undefined
      }
      this.reps.push(p)
      this.pending = null
    }
    this.reps.push(rec)
    return { score, issues, bottomT: rec.bottomT }
  }

  /** Final reps: leaves out an odd first or last movement (setup / stopping). */
  protected finalReps(): RepRecord[] {
    let reps = [...this.reps]
    if (!reps.length && this.pending) reps = [this.pending]
    if (reps.length >= 3) {
      const amp = median(reps.map((r) => r.amp))
      const dur = median(reps.map((r) => r.duration))
      const odd = (r: RepRecord) => r.duration > dur * 2.5 || (this.needs === 'pose' && amp > 0 && (r.amp < amp * 0.5 || r.amp > amp * 1.7))
      if (odd(reps[0])) reps.shift()
      if (reps.length >= 3 && odd(reps[reps.length - 1])) reps.pop()
    }
    return reps
  }

  summary(): Summary {
    const reps = this.finalReps()
    const issues: Record<string, number> = { ...this.issueCount }
    for (const r of reps) for (const i of r.issues) issues[i] = (issues[i] ?? 0) + 1
    const score = reps.length ? Math.round(reps.reduce((a, r) => a + r.score, 0) / reps.length) : 0
    const dropped = this.reps.length + (this.pending && !this.reps.length ? 1 : 0) - reps.length
    return { reps: reps.length, seconds: Math.round(this.seconds), score, issues, ignored: this.ignored + Math.max(0, dropped) }
  }
}

function similar(a: RepRecord, b: RepRecord): boolean {
  const ampOk = a.amp >= b.amp * 0.5 && b.amp >= a.amp * 0.5
  const durOk = a.duration < b.duration * 3 && b.duration < a.duration * 3
  return ampOk && durOk
}

/** Hip tolerance (fraction of body length). Generous, because a phone on the floor films from below. */
const SAG = 0.08
const PIKE = 0.14

// ---------------------------------------------------------------------------
// Push-ups, phone placed sideways: elbow angle + body line
// ---------------------------------------------------------------------------
export class PushupSideAnalyzer extends Analyzer {
  readonly kind = 'reps' as const
  readonly needs = 'pose' as const
  private elbow = new Smoother()
  private counter = new ThresholdCounter(115, 145, true)
  private maxSag = 0
  private maxPike = 0

  process(f: FrameInput): Output {
    const lm = f.pose
    if (!lm) return { status: 'searching', hint: 'Stell das Handy seitlich auf, ganzer Körper im Bild' }
    const s = this.sides.pick(lm)
    const b = side(lm, s)
    if (vis(b.shoulder) < 0.5 || vis(b.elbow) < 0.45 || vis(b.wrist) < 0.25 || vis(b.hip) < 0.45) {
      return { status: 'searching', hint: 'Schulter, Arm und Hüfte müssen sichtbar sein' }
    }
    const e = this.elbow.push(angle(b.shoulder, b.elbow, b.wrist, f.aspect))
    const bad: number[] = []
    let hint: string | undefined
    if (vis(b.ankle) >= 0.4) {
      const dev = hipDeviation(b.shoulder, b.hip, b.ankle, f.aspect)
      if (this.counter.phase === 'down' || e < 140) {
        this.maxSag = Math.max(this.maxSag, dev)
        this.maxPike = Math.max(this.maxPike, -dev)
      }
      if (dev > SAG || dev < -PIKE) {
        bad.push(s === 'l' ? P.lHip : P.rHip)
        hint = dev > 0 ? ISSUES.hips_sag : ISSUES.hips_high
      }
    }
    const ev = this.counter.update(e, f.t)
    let rep: RepResult | undefined
    if (ev) {
      const issues: string[] = []
      if (ev.peak > 100) issues.push('depth')
      if (ev.start < 155) issues.push('lockout')
      if (this.maxSag > SAG) issues.push('hips_sag')
      else if (this.maxPike > PIKE) issues.push('hips_high')
      if (ev.duration < 250) issues.push('tempo')
      rep = this.finishRep(issues, ev)
      this.maxSag = 0
      this.maxPike = 0
    }
    return { status: 'ready', rep, hint, bad }
  }
}

// ---------------------------------------------------------------------------
// Push-ups, phone flat under the chest: the face comes closer → face box grows.
// Falls back to image brightness if no face is found (chest covers the camera).
// ---------------------------------------------------------------------------
export class PushupFaceAnalyzer extends Analyzer {
  readonly kind = 'reps' as const
  readonly needs = 'face' as const
  private baseline: number[] = []
  private base = 0
  private ratio = new Smoother(0.5)
  private counter = new ThresholdCounter(1.3, 1.12, false)
  private lum = new AdaptiveCounter(0.06, 4000, 450)
  private lumSmooth = new Smoother(0.5)
  private bestPeak = 0
  private lastFace = 0
  private lastRatio = 1
  private peaks: number[] = []
  mode: 'face' | 'light' = 'face'

  process(f: FrameInput): Output {
    if (f.face) this.lastFace = f.t
    // calibrate the top position for ~1 s
    if (!this.base) {
      if (!f.face) return { status: 'searching', hint: 'Handy unter die Brust legen, Gesicht in die Kamera' }
      this.baseline.push(f.face.width)
      if (this.baseline.length > 20) this.baseline.shift()
      if (this.baseline.length < 20) return { status: 'calibrating', hint: 'Oben halten …' }
      const sorted = [...this.baseline].sort((a, b) => a - b)
      const med = sorted[Math.floor(sorted.length / 2)]
      // only a still top position counts: getting down over the phone moves the face a lot
      if ((sorted[sorted.length - 1] - sorted[0]) / med > 0.15) return { status: 'calibrating', hint: 'Oben halten …' }
      this.base = med
      return { status: 'ready' }
    }

    // no face for a long time → switch to brightness
    if (this.mode === 'face' && f.t - this.lastFace > 3000 && f.luminance !== undefined) this.mode = 'light'
    if (this.mode === 'light' && f.face) this.mode = 'face'

    let ev: RepEvent | null = null
    if (this.mode === 'face' && f.face) {
      this.lastRatio = this.ratio.push(f.face.width / this.base)
      ev = this.counter.update(this.lastRatio, f.t)
    } else if (this.mode === 'face' && !f.face && this.lastRatio > 1.15 && f.t - this.lastFace < 3000) {
      // the face got too close for the detector: you are at the bottom
      ev = this.counter.update(Math.max(this.lastRatio, this.counter.down + 0.05), f.t)
    } else if (this.mode === 'light' && f.luminance !== undefined) {
      // chest approaching the camera darkens the picture
      const evL = this.lum.update(-this.lumSmooth.push(f.luminance), f.t)
      if (evL) return { status: 'ready', rep: this.finishRep(evL.duration < 250 ? ['tempo'] : [], evL), hint: 'Zähle über die Helligkeit' }
      return { status: 'ready', hint: 'Zähle über die Helligkeit' }
    }
    let rep: RepResult | undefined
    if (ev) {
      const issues: string[] = []
      this.bestPeak = Math.max(this.bestPeak, ev.peak)
      // depth is judged against your own deepest rep
      if (this.count >= 1 && ev.peak < 1 + (this.bestPeak - 1) * 0.75) issues.push('depth')
      if (ev.start > 1.2) issues.push('lockout')
      if (ev.duration < 250) issues.push('tempo')
      rep = this.finishRep(issues, ev)
      // fit the thresholds to your own range of motion (phone height, arm length)
      this.peaks.push(ev.peak)
      if (this.peaks.length >= 2) {
        const sorted = [...this.peaks].slice(-6).sort((a, b) => a - b)
        const med = sorted[Math.floor(sorted.length / 2)]
        this.counter.down = Math.min(1.3, Math.max(1.17, 1 + (med - 1) * 0.6))
        this.counter.up = Math.min(1.12, Math.max(1.05, 1 + (med - 1) * 0.25))
      }
    }
    return { status: 'ready', rep }
  }
}

// ---------------------------------------------------------------------------
// Squats and lunges. Counting uses the hip height above the feet relative to your
// standing height: works filmed from the front AND from the side (a knee angle
// is useless from the front because the bend points towards the camera).
// ---------------------------------------------------------------------------
export class SquatAnalyzer extends Analyzer {
  readonly kind = 'reps' as const
  readonly needs = 'pose' as const
  private h = new Smoother(0.4)
  private standing = 0
  private counter = new ThresholdCounter(0.8, 0.92, true)
  private maxLean = 0
  private kneesIn = false

  process(f: FrameInput): Output {
    const lm = f.pose
    if (!lm) return { status: 'searching', hint: 'Ganzer Körper ins Bild, ca. 2–3 m Abstand' }
    const hips = [P.lHip, P.rHip].filter((i) => vis(lm[i]) >= 0.5)
    const ankles = [P.lAnkle, P.rAnkle].filter((i) => vis(lm[i]) >= 0.4)
    if (!hips.length || !ankles.length) return { status: 'searching', hint: 'Hüfte und Füsse müssen sichtbar sein' }
    const hipY = hips.reduce((a, i) => a + lm[i].y, 0) / hips.length
    const ankleY = ankles.reduce((a, i) => a + lm[i].y, 0) / ankles.length
    const height = this.h.push(Math.max(0, ankleY - hipY))
    // standing height = highest hip position seen (slowly forgets, if you step closer/further).
    // Before you stand still in the start position (walking back from the phone after a rest)
    // it simply follows you: being close to the camera must not become the reference.
    this.standing = this.armed ? Math.max(height, this.standing * 0.9995) : height
    if (this.standing < 0.05) return { status: 'searching', hint: 'Ganzer Körper ins Bild' }
    const r = height / this.standing

    const b = side(lm, this.sides.pick(lm))
    const bad: number[] = []
    let hint: string | undefined
    if (r < 0.85) {
      if (vis(b.shoulder) >= 0.5 && vis(b.hip) >= 0.5) this.maxLean = Math.max(this.maxLean, fromVertical(b.shoulder, b.hip, f.aspect))
      if (visible(lm, [P.lKnee, P.rKnee, P.lAnkle, P.rAnkle], 0.5)) {
        const kneeW = Math.abs(lm[P.lKnee].x - lm[P.rKnee].x)
        const ankleW = Math.abs(lm[P.lAnkle].x - lm[P.rAnkle].x)
        // only meaningful when filmed from the front (feet clearly apart in the image)
        if (ankleW > 0.08 && kneeW < ankleW * 0.75) {
          this.kneesIn = true
          bad.push(P.lKnee, P.rKnee)
          hint = ISSUES.knees_in
        }
      }
    }
    const ev = this.counter.update(r, f.t)
    let rep: RepResult | undefined
    if (ev) {
      const issues: string[] = []
      // hip should come down to about knee height (≈ 0.55–0.65 of standing height)
      if (ev.peak > 0.68) issues.push('depth')
      if (ev.start < 0.95) issues.push('lockout')
      if (this.maxLean > 55) issues.push('torso')
      if (this.kneesIn) issues.push('knees_in')
      if (ev.duration < 300) issues.push('tempo')
      rep = this.finishRep(issues, ev)
      this.maxLean = 0
      this.kneesIn = false
    }
    return { status: 'ready', rep, hint, bad }
  }
}

// ---------------------------------------------------------------------------
// Plank / side plank: counts seconds while the body is a straight line
// ---------------------------------------------------------------------------
export class PlankAnalyzer extends Analyzer {
  readonly kind = 'hold' as const
  readonly needs = 'pose' as const
  private last = 0
  private good = 0
  private total = 0

  process(f: FrameInput): Output {
    const dt = this.last ? Math.min(0.25, (f.t - this.last) / 1000) : 0
    this.last = f.t
    const lm = f.pose
    if (!lm) return { status: 'searching', hint: 'Seitlich filmen, ganzer Körper im Bild' }
    const b = side(lm, this.sides.pick(lm))
    if (vis(b.shoulder) < 0.5 || vis(b.hip) < 0.5 || vis(b.ankle) < 0.4) return { status: 'searching', hint: 'Schulter, Hüfte und Füsse müssen sichtbar sein' }
    const flat = fromHorizontal(b.shoulder, b.ankle, f.aspect) < 35
    const dev = hipDeviation(b.shoulder, b.hip, b.ankle, f.aspect)
    if (!flat) return { status: 'ready', hint: 'In Position gehen', holding: false }
    this.seconds += dt
    this.total += dt
    const ok = dev <= SAG && dev >= -PIKE
    if (ok) this.good += dt
    else this.issueCount[dev > 0 ? 'hips_sag' : 'hips_high'] = (this.issueCount[dev > 0 ? 'hips_sag' : 'hips_high'] ?? 0) + dt
    return { status: 'ready', holding: true, hint: ok ? undefined : dev > 0 ? ISSUES.hips_sag : ISSUES.hips_high, bad: ok ? [] : [P.lHip, P.rHip] }
  }

  summary(): Summary {
    const s = super.summary()
    return { ...s, score: this.total ? Math.round((this.good / this.total) * 100) : 0, issues: Object.fromEntries(Object.entries(this.issueCount).map(([k, v]) => [k, Math.round(v)])) }
  }
}

/** Other holds (wall sit, hollow hold …): counts time while the body is in the picture. */
export class HoldAnalyzer extends Analyzer {
  readonly kind = 'hold' as const
  readonly needs = 'pose' as const
  private last = 0
  process(f: FrameInput): Output {
    const dt = this.last ? Math.min(0.25, (f.t - this.last) / 1000) : 0
    this.last = f.t
    if (!visible(f.pose, [P.lShoulder, P.rShoulder, P.lHip, P.rHip], 0.4)) return { status: 'searching', hint: 'Ganzer Körper ins Bild', holding: false }
    this.seconds += dt
    return { status: 'ready', holding: true }
  }
  summary(): Summary {
    const s = super.summary()
    return { ...s, score: 100 }
  }
}

// ---------------------------------------------------------------------------
// Any other exercise: watch several joint signals and lock onto the one that moves
// ---------------------------------------------------------------------------
type Signal = { name: string; idx: number[]; minRange: number; get: (lm: Landmark[], aspect: number, torso: number) => number }

const ang = (a: number, b: number, c: number) => (lm: Landmark[], asp: number) => angle(lm[a], lm[b], lm[c], asp)
const height = (i: number) => (lm: Landmark[], _asp: number, torso: number) => (-lm[i].y / torso) * 100

const SIGNALS: Record<string, Signal> = {
  elbowL: { name: 'elbowL', idx: [11, 13, 15], minRange: 45, get: ang(11, 13, 15) },
  elbowR: { name: 'elbowR', idx: [12, 14, 16], minRange: 45, get: ang(12, 14, 16) },
  shoulderL: { name: 'shoulderL', idx: [23, 11, 13], minRange: 40, get: ang(23, 11, 13) },
  shoulderR: { name: 'shoulderR', idx: [24, 12, 14], minRange: 40, get: ang(24, 12, 14) },
  kneeL: { name: 'kneeL', idx: [23, 25, 27], minRange: 40, get: ang(23, 25, 27) },
  kneeR: { name: 'kneeR', idx: [24, 26, 28], minRange: 40, get: ang(24, 26, 28) },
  hipL: { name: 'hipL', idx: [11, 23, 25], minRange: 35, get: ang(11, 23, 25) },
  hipR: { name: 'hipR', idx: [12, 24, 26], minRange: 35, get: ang(12, 24, 26) },
  wristYL: { name: 'wristYL', idx: [15, 11, 23], minRange: 45, get: height(15) },
  wristYR: { name: 'wristYR', idx: [16, 12, 24], minRange: 45, get: height(16) },
  hipY: { name: 'hipY', idx: [23, 24, 11], minRange: 30, get: (lm, _a, t) => (-((lm[23].y + lm[24].y) / 2) / t) * 100 },
  noseY: { name: 'noseY', idx: [0, 11, 23], minRange: 35, get: height(0) },
}

const GROUPS: Record<'upper' | 'lower' | 'hinge' | 'all', string[]> = {
  upper: ['elbowL', 'elbowR', 'shoulderL', 'shoulderR', 'wristYL', 'wristYR'],
  lower: ['kneeL', 'kneeR', 'hipL', 'hipR', 'hipY'],
  hinge: ['hipL', 'hipR', 'noseY', 'hipY'],
  all: Object.keys(SIGNALS),
}

export function groupFor(pattern?: Pattern): keyof typeof GROUPS {
  if (!pattern) return 'all'
  if (['push_h', 'push_v', 'pull_h', 'pull_v', 'biceps', 'triceps', 'shoulders', 'chest_iso'].includes(pattern)) return 'upper'
  if (['squat', 'lunge', 'legs_iso', 'calves'].includes(pattern)) return 'lower'
  if (pattern === 'hinge') return 'hinge'
  return 'all'
}

export class GenericAnalyzer extends Analyzer {
  readonly kind = 'reps' as const
  readonly needs = 'pose' as const
  private signals: Signal[]
  private counters = new Map<string, AdaptiveCounter>()
  private smooth = new Map<string, Smoother>()
  private spans = new Map<string, number>()
  private amplitudes: number[] = []
  locked: string | null = null
  protected confirmFirst = true

  constructor(group: keyof typeof GROUPS = 'all') {
    super()
    this.signals = GROUPS[group].map((k) => SIGNALS[k])
    for (const s of this.signals) {
      this.counters.set(s.name, new AdaptiveCounter(s.minRange))
      this.smooth.set(s.name, new Smoother())
    }
  }

  process(f: FrameInput): Output {
    const lm = f.pose
    if (!lm) return { status: 'searching', hint: 'Ganzer Körper ins Bild' }
    const torso = Math.max(0.05, Math.abs((lm[11].y + lm[12].y) / 2 - (lm[23].y + lm[24].y) / 2))
    let rep: RepResult | undefined
    let leader: string | null = null
    let best = 0
    const events = new Map<string, RepEvent>()
    for (const s of this.signals) {
      if (!visible(lm, s.idx, 0.5)) continue
      const v = this.smooth.get(s.name)!.push(s.get(lm, f.aspect, torso))
      const c = this.counters.get(s.name)!
      const ev = c.update(v, f.t)
      if (ev) events.set(s.name, ev)
      const { min, max } = c.range()
      const ratio = (max - min) / s.minRange
      this.spans.set(s.name, ratio)
      if (ratio > best) {
        best = ratio
        leader = s.name
      }
    }
    // the signal that moves the most (relative to its expected range) is the exercise
    const owner = this.locked ?? leader
    const ev = owner ? events.get(owner) : undefined
    {
      if (ev && owner) {
        this.locked ??= owner
        const amp = Math.abs(ev.peak - ev.start)
        this.amplitudes.push(amp)
        const sorted = [...this.amplitudes].sort((a, b) => a - b)
        const median = sorted[Math.floor(sorted.length / 2)]
        const issues: string[] = []
        if (this.amplitudes.length >= 3 && amp < median * 0.6) issues.push('partial')
        if (ev.duration < 200) issues.push('tempo')
        rep = this.finishRep(issues, ev)
      }
    }
    return { status: best >= 1 || this.locked ? 'ready' : 'calibrating', rep, hint: !this.locked && best < 1 ? 'Starte die Bewegung' : undefined }
  }
}

// ---------------------------------------------------------------------------
// Sit-ups and crunches, filmed from the side: torso angle against the floor
// ---------------------------------------------------------------------------
export class SitupAnalyzer extends Analyzer {
  readonly kind = 'reps' as const
  readonly needs = 'pose' as const
  private torso = new Smoother(0.4)
  private counter = new AdaptiveCounter(14, 5000, 500)
  private amps: number[] = []

  process(f: FrameInput): Output {
    const lm = f.pose
    if (!lm) return { status: 'searching', hint: 'Handy seitlich hinstellen, ganzer Körper im Bild' }
    const b = side(lm, this.sides.pick(lm))
    if (vis(b.shoulder) < 0.5 || vis(b.hip) < 0.5) return { status: 'searching', hint: 'Schulter und Hüfte müssen sichtbar sein' }
    const a = this.torso.push(fromHorizontal(b.shoulder, b.hip, f.aspect))
    const ev = this.counter.update(a, f.t)
    let rep: RepResult | undefined
    if (ev) {
      const amp = Math.abs(ev.peak - ev.start)
      this.amps.push(amp)
      const issues: string[] = []
      if (this.amps.length >= 3 && amp < median(this.amps) * 0.65) issues.push('situp_high')
      if (ev.duration < 300) issues.push('tempo')
      rep = this.finishRep(issues, ev)
    }
    return { status: 'ready', rep }
  }
}

// ---------------------------------------------------------------------------
// Jumping jacks, filmed from the front: arms over the head + feet apart
// ---------------------------------------------------------------------------
export class JackAnalyzer extends Analyzer {
  readonly kind = 'reps' as const
  readonly needs = 'pose' as const
  private open = new Smoother(0.5)
  private counter = new ThresholdCounter(0.62, 0.35, false, 300)
  private maxArm = 0
  private maxLeg = 0

  process(f: FrameInput): Output {
    const lm = f.pose
    if (!visible(lm, [P.lShoulder, P.rShoulder, P.lHip, P.rHip, P.lWrist, P.rWrist], 0.4) || !visible(lm, [P.lAnkle, P.rAnkle], 0.3)) {
      return { status: 'searching', hint: 'Von vorne filmen, Kopf bis Füsse im Bild' }
    }
    const l = lm!
    const shoulderY = (l[P.lShoulder].y + l[P.rShoulder].y) / 2
    const hipY = (l[P.lHip].y + l[P.rHip].y) / 2
    const torso = Math.max(0.05, hipY - shoulderY)
    const wristY = (l[P.lWrist].y + l[P.rWrist].y) / 2
    const shoulderW = Math.max(0.03, Math.abs(l[P.lShoulder].x - l[P.rShoulder].x))
    const ankleW = Math.abs(l[P.lAnkle].x - l[P.rAnkle].x)
    // arms: 0 = hands at the hips, 1 = hands clearly above the head
    const arm = Math.max(0, Math.min(1, ((hipY - wristY) / torso) / 1.8))
    // legs: 0 = feet together, 1 = feet about two shoulder widths apart
    const leg = Math.max(0, Math.min(1, (ankleW / shoulderW - 0.8) / 1.2))
    const v = this.open.push((arm + leg) / 2)
    if (this.counter.phase === 'down') {
      this.maxArm = Math.max(this.maxArm, arm)
      this.maxLeg = Math.max(this.maxLeg, leg)
    }
    const ev = this.counter.update(v, f.t)
    let rep: RepResult | undefined
    if (ev) {
      const issues: string[] = []
      if (this.maxArm < 0.8) issues.push('arms_up')
      if (this.maxLeg < 0.45) issues.push('legs_wide')
      rep = this.finishRep(issues, ev)
      this.maxArm = 0
      this.maxLeg = 0
    }
    return { status: 'ready', rep }
  }
}

// ---------------------------------------------------------------------------
export type PushupMode = 'face' | 'side'

export function createAnalyzer(ex: Exercise, pushupMode: PushupMode = 'face'): Analyzer {
  if (ex.camera === 'pushup') return pushupMode === 'face' ? new PushupFaceAnalyzer() : new PushupSideAnalyzer()
  if (ex.load === 'time') {
    if (/plank|side_bridge|hollow|push_up_to_side/i.test(ex.id) || /stütz|plank/i.test(ex.title)) return new PlankAnalyzer()
    return new HoldAnalyzer()
  }
  if (ex.camera === 'situp') return new SitupAnalyzer()
  if (ex.camera === 'jack') return new JackAnalyzer()
  if (ex.camera === 'squat' || ex.pattern === 'squat' || ex.pattern === 'lunge') return new SquatAnalyzer()
  return new GenericAnalyzer(groupFor(ex.pattern))
}

/** Short German instructions on how to place the phone. */
export function setupHint(ex: Exercise, mode: PushupMode): string {
  if (ex.camera === 'pushup')
    return mode === 'face'
      ? 'Leg das Handy flach unter deine Brust, Bildschirm nach oben. Die Frontkamera sieht dein Gesicht und zählt, wie nah du kommst.'
      : 'Stell das Handy seitlich ca. 2 m entfernt auf den Boden, sodass dein ganzer Körper von der Seite zu sehen ist. So prüft die App auch Hüfte und Tiefe.'
  if (ex.camera === 'squat' || ex.pattern === 'squat' || ex.pattern === 'lunge')
    return 'Stell das Handy 2–3 m entfernt auf, von vorne oder von der Seite. Kopf bis Füsse müssen im Bild sein. Bleib zu Beginn kurz aufrecht stehen.'
  if (ex.camera === 'situp') return 'Stell das Handy seitlich ca. 2 m entfernt auf den Boden, sodass Kopf bis Füsse zu sehen sind. Leg dich hin und bleib kurz ruhig liegen, dann geht es los.'
  if (ex.camera === 'jack') return 'Stell das Handy 2–3 m vor dich, Kopf bis Füsse im Bild. Steh kurz ruhig mit geschlossenen Beinen, dann loslegen.'
  if (ex.load === 'time') return 'Stell das Handy seitlich auf, sodass dein ganzer Körper zu sehen ist. Die Zeit läuft nur, solange du richtig in Position bist.'
  return 'Stell das Handy so auf, dass dein ganzer Körper zu sehen ist, ca. 2–3 m entfernt. Geh in die Startposition und halte kurz still: Einrichten (z. B. Ellbogen auf der Bank positionieren) zählt nicht mit.'
}
