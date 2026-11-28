import type { Exercise, Pattern } from '@/lib/types'
import { AdaptiveCounter, Smoother, ThresholdCounter, type RepEvent } from './counter'
import { P, angle, bestSide, fromHorizontal, fromVertical, hipDeviation, side, vis, visible, type Landmark } from './geometry'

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
}

export interface Summary {
  reps: number
  seconds: number
  score: number
  issues: Record<string, number>
}

export abstract class Analyzer {
  abstract readonly kind: 'reps' | 'hold'
  abstract readonly needs: 'pose' | 'face'
  count = 0
  seconds = 0
  protected scores: number[] = []
  protected issueCount: Record<string, number> = {}

  abstract process(f: FrameInput): Output

  protected finishRep(issues: string[], ev?: RepEvent): RepResult {
    const score = Math.max(40, 100 - issues.length * 25)
    this.count++
    this.scores.push(score)
    for (const i of issues) this.issueCount[i] = (this.issueCount[i] ?? 0) + 1
    return { score, issues, bottomT: ev ? ev.t - ev.duration / 2 : undefined }
  }

  summary(): Summary {
    const score = this.scores.length ? Math.round(this.scores.reduce((a, b) => a + b, 0) / this.scores.length) : 0
    return { reps: this.count, seconds: Math.round(this.seconds), score, issues: { ...this.issueCount } }
  }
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
    const s = bestSide(lm)
    const b = side(lm, s)
    if (vis(b.shoulder) < 0.5 || vis(b.elbow) < 0.5 || vis(b.wrist) < 0.4 || vis(b.hip) < 0.5) {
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
  mode: 'face' | 'light' = 'face'

  process(f: FrameInput): Output {
    if (f.face) this.lastFace = f.t
    // calibrate the top position for ~1 s
    if (!this.base) {
      if (!f.face) return { status: 'searching', hint: 'Handy unter die Brust legen, Gesicht in die Kamera' }
      this.baseline.push(f.face.width)
      if (this.baseline.length < 20) return { status: 'calibrating', hint: 'Oben halten …' }
      const sorted = [...this.baseline].sort((a, b) => a - b)
      this.base = sorted[Math.floor(sorted.length / 2)]
      return { status: 'ready' }
    }

    // no face for a while → switch to brightness
    if (this.mode === 'face' && f.t - this.lastFace > 1500 && f.luminance !== undefined) this.mode = 'light'
    if (this.mode === 'light' && f.face) this.mode = 'face'

    let ev: RepEvent | null = null
    if (this.mode === 'face' && f.face) {
      ev = this.counter.update(this.ratio.push(f.face.width / this.base), f.t)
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
    // standing height = highest hip position seen (slowly forgets, if you step closer/further)
    this.standing = Math.max(height, this.standing * 0.9995)
    if (this.standing < 0.05) return { status: 'searching', hint: 'Ganzer Körper ins Bild' }
    const r = height / this.standing

    const b = side(lm, bestSide(lm))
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
    const b = side(lm, bestSide(lm))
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
export type PushupMode = 'face' | 'side'

export function createAnalyzer(ex: Exercise, pushupMode: PushupMode = 'face'): Analyzer {
  if (ex.camera === 'pushup') return pushupMode === 'face' ? new PushupFaceAnalyzer() : new PushupSideAnalyzer()
  if (ex.load === 'time') {
    if (/plank|side_bridge|hollow|push_up_to_side/i.test(ex.id) || /stütz|plank/i.test(ex.title)) return new PlankAnalyzer()
    return new HoldAnalyzer()
  }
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
  if (ex.load === 'time') return 'Stell das Handy seitlich auf, sodass dein ganzer Körper zu sehen ist. Die Zeit läuft nur, solange du richtig in Position bist.'
  return 'Stell das Handy so auf, dass dein ganzer Körper zu sehen ist, ca. 2–3 m entfernt. Die App erkennt die Bewegung selbst und zählt mit.'
}
