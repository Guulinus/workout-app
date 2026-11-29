// Rep counting state machines. Pure logic, no camera: fed with one number per video frame.

/** Exponential moving average to remove jitter from the pose model. */
export class Smoother {
  private v: number | null = null
  private raw: number[] = []
  constructor(private alpha = 0.45) {}
  push(x: number): number {
    // median of the last 3 raw values: a single wrong frame (the model briefly
    // swapping a joint) no longer crosses a threshold and creates a fake rep
    this.raw.push(x)
    if (this.raw.length > 3) this.raw.shift()
    const m = this.raw.length < 3 ? x : [...this.raw].sort((a, b) => a - b)[1]
    this.v = this.v === null ? m : this.v + this.alpha * (m - this.v)
    return this.v
  }
  reset() {
    this.v = null
    this.raw = []
  }
}

export interface RepEvent {
  /** time the rep finished (ms) */
  t: number
  /** most extreme value during the rep (e.g. smallest elbow angle) */
  peak: number
  /** value at the start position before the rep */
  start: number
  duration: number
}

/**
 * Counts reps with fixed thresholds and hysteresis.
 * `lowIsDown`: true when the "down" position has the smaller value (elbow angle in a push-up).
 * A rep = start position → past `down` threshold → back past `up` threshold.
 */
export class ThresholdCounter {
  phase: 'up' | 'down' = 'up'
  count = 0
  private peak = 0
  private startVal = 0
  private downAt = 0
  private lastRep = -Infinity
  private armed = false

  constructor(
    public down: number,
    public up: number,
    private lowIsDown = true,
    private minRepMs = 350,
  ) {}

  private isPastDown(v: number) {
    return this.lowIsDown ? v <= this.down : v >= this.down
  }
  private isPastUp(v: number) {
    return this.lowIsDown ? v >= this.up : v <= this.up
  }
  private moreExtreme(a: number, b: number) {
    return this.lowIsDown ? a < b : a > b
  }

  /** Returns a RepEvent when a rep was completed with this frame. */
  update(v: number, t: number): RepEvent | null {
    if (this.phase === 'up') {
      // need to see the start position once before counting (avoids a rep at startup)
      if (this.isPastUp(v)) {
        // remember the most extended position reached at the top (for the lockout check)
        if (!this.armed || this.moreExtreme(this.startVal, v)) this.startVal = v
        this.armed = true
      }
      if (this.armed && this.isPastDown(v)) {
        this.phase = 'down'
        this.peak = v
        this.downAt = t
      }
      return null
    }
    if (this.moreExtreme(v, this.peak)) this.peak = v
    if (this.isPastUp(v)) {
      this.phase = 'up'
      if (t - this.lastRep < this.minRepMs) return null
      this.lastRep = t
      this.count++
      const ev = { t, peak: this.peak, start: this.startVal, duration: t - this.downAt }
      this.startVal = v
      return ev
    }
    return null
  }

  reset() {
    this.phase = 'up'
    this.count = 0
    this.armed = false
    this.lastRep = -Infinity
  }
}

/**
 * Counts reps of any movement without knowing thresholds in advance.
 * It watches the recent range of the signal and counts a rep when the signal
 * travels from one end of that range to the other and back.
 */
export class AdaptiveCounter {
  count = 0
  phase: 'a' | 'b' = 'a'
  private hist: { t: number; v: number }[] = []
  private lastRep = -Infinity
  private extreme = 0
  private startVal = 0
  private leftAt = 0
  private started = false
  private direction: 1 | -1 | 0 = 0

  constructor(
    /** minimal range (in signal units) to count as a real movement */
    private minRange: number,
    private windowMs = 4000,
    private minRepMs = 400,
  ) {}

  range(): { min: number; max: number } {
    let min = Infinity
    let max = -Infinity
    for (const h of this.hist) {
      if (h.v < min) min = h.v
      if (h.v > max) max = h.v
    }
    return { min, max }
  }

  update(v: number, t: number): RepEvent | null {
    this.hist.push({ t, v })
    while (this.hist.length && this.hist[0].t < t - this.windowMs) this.hist.shift()
    const { min, max } = this.range()
    const span = max - min
    if (span < this.minRange) return null
    const lo = min + span * 0.3
    const hi = max - span * 0.3

    if (!this.started) {
      // The start position is where the person rested at the beginning of the window.
      // By the time the range is big enough, the first rep may already be under way.
      const rest = this.hist[0].v
      const restHigh = Math.abs(rest - max) < Math.abs(rest - min)
      this.started = true
      this.direction = restHigh ? -1 : 1
      this.startVal = rest
      const alreadyLeft = restHigh ? v <= lo : v >= hi
      this.phase = alreadyLeft ? 'b' : 'a'
      this.extreme = v
      this.leftAt = t
      return null
    }

    if (this.phase === 'a') {
      const left = this.direction === 1 ? v >= hi : v <= lo
      if (left) {
        this.phase = 'b'
        this.extreme = v
        this.leftAt = t
      }
      return null
    }
    if (this.direction === 1 ? v > this.extreme : v < this.extreme) this.extreme = v
    const back = this.direction === 1 ? v <= lo : v >= hi
    if (back) {
      this.phase = 'a'
      this.startVal = v
      if (t - this.lastRep < this.minRepMs) return null
      this.lastRep = t
      this.count++
      return { t, peak: this.extreme, start: this.startVal, duration: t - this.leftAt }
    }
    return null
  }
}
