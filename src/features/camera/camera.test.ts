import { describe, expect, it } from 'vitest'
import { AdaptiveCounter, ThresholdCounter } from './counter'
import { GenericAnalyzer, JackAnalyzer, PushupFaceAnalyzer, PushupSideAnalyzer, SitupAnalyzer, SquatAnalyzer } from './analyzers'
import type { Landmark } from './geometry'

// deterministic pseudo random jitter
let seed = 1
const rand = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647 - 0.5
}

/** Cosine wave between `top` and `bottom`, starting at `top`. 30 fps. */
function wave(top: number, bottom: number, reps: number, repMs = 1600, restMs = 800, jitter = 0) {
  const out: { t: number; v: number }[] = []
  let t = 0
  for (; t < restMs; t += 33) out.push({ t, v: top + rand() * jitter })
  for (let r = 0; r < reps; r++) {
    for (let p = 0; p < repMs; p += 33) {
      const phase = (1 - Math.cos((p / repMs) * 2 * Math.PI)) / 2 // 0 → 1 → 0
      out.push({ t, v: top + (bottom - top) * phase + rand() * jitter })
      t += 33
    }
  }
  for (let e = 0; e < restMs; e += 33, t += 33) out.push({ t, v: top + rand() * jitter })
  return out
}

describe('ThresholdCounter', () => {
  it('counts full reps despite jitter', () => {
    const c = new ThresholdCounter(100, 150, true)
    for (const { t, v } of wave(170, 75, 6, 1600, 800, 6)) c.update(v, t)
    expect(c.count).toBe(6)
  })
  it('ignores half reps', () => {
    const c = new ThresholdCounter(100, 150, true)
    for (const { t, v } of wave(170, 120, 5)) c.update(v, t)
    expect(c.count).toBe(0)
  })
  it('does not count a rep when starting in the bottom position', () => {
    const c = new ThresholdCounter(100, 150, true)
    c.update(80, 0)
    c.update(170, 500)
    expect(c.count).toBe(0)
  })
})

describe('AdaptiveCounter', () => {
  it('counts any oscillating signal without knowing thresholds', () => {
    for (const [top, bottom] of [[160, 40], [-20, 30], [0.2, 0.9]] as const) {
      const c = new AdaptiveCounter(Math.abs(top - bottom) * 0.4)
      for (const { t, v } of wave(top, bottom, 5, 1500, 1000, Math.abs(top - bottom) * 0.03)) c.update(v, t)
      expect(c.count).toBe(5)
    }
  })
  it('ignores standing still', () => {
    const c = new AdaptiveCounter(30)
    for (let t = 0; t < 5000; t += 33) c.update(120 + rand() * 6, t)
    expect(c.count).toBe(0)
  })
})

// ---------------- synthetic poses ----------------
function emptyPose(): Landmark[] {
  return Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.1 }))
}

/** Side view push-up: left side visible, elbow angle `theta`, hip offset `sag` (down = positive). */
function pushupPose(theta: number, sag = 0): Landmark[] {
  const lm = emptyPose()
  const S = { x: 0.3, y: 0.5 }
  const W = { x: 0.3, y: 0.75 }
  const d = W.y - S.y
  const half = (theta * Math.PI) / 360
  const L = d / (2 * Math.sin(half))
  const h = L * Math.cos(half)
  const E = { x: S.x - h, y: (S.y + W.y) / 2 }
  lm[11] = { ...S, visibility: 0.99 }
  lm[13] = { ...E, visibility: 0.99 }
  lm[15] = { ...W, visibility: 0.99 }
  lm[23] = { x: 0.6, y: 0.52 + sag, visibility: 0.99 }
  lm[25] = { x: 0.75, y: 0.535 + sag / 2, visibility: 0.99 }
  lm[27] = { x: 0.9, y: 0.55, visibility: 0.99 }
  return lm
}

describe('PushupSideAnalyzer', () => {
  it('counts clean push-ups with full score', () => {
    const a = new PushupSideAnalyzer()
    for (const { t, v } of wave(172, 80, 5, 1600, 800, 3)) a.step({ t, pose: pushupPose(v), aspect: 1 })
    const s = a.summary()
    expect(s.reps).toBe(5)
    expect(s.score).toBe(100)
  })
  it('flags a sagging hip and shallow reps', () => {
    const a = new PushupSideAnalyzer()
    for (const { t, v } of wave(172, 108, 4)) a.step({ t, pose: pushupPose(v, 0.08), aspect: 1 })
    const s = a.summary()
    expect(s.reps).toBe(4)
    expect(s.issues.hips_sag).toBe(4)
    expect(s.issues.depth).toBe(4)
  })
})

describe('PushupFaceAnalyzer', () => {
  it('calibrates the top position and counts by face size', () => {
    const a = new PushupFaceAnalyzer()
    for (const { t, v } of wave(0.2, 0.36, 6, 1600, 1200, 0.004)) a.step({ t, face: { width: v }, aspect: 1 })
    expect(a.summary().reps).toBe(6)
  })
  it('does not calibrate while you are still getting down over the phone', () => {
    const a = new PushupFaceAnalyzer()
    let t = 0
    // after a rest: the face comes closer and further while you get into position
    for (let k = 0; k < 40; k++, t += 33) a.step({ t, face: { width: 0.32 - (k / 40) * 0.12 + Math.sin(k / 2) * 0.03 }, aspect: 1 })
    for (const { t: dt, v } of wave(0.2, 0.36, 6, 1600, 1200, 0.004)) a.step({ t: t + dt, face: { width: v }, aspect: 1 })
    expect(a.summary().reps).toBe(6)
  })
})

describe('SquatAnalyzer', () => {
  // front view: hip height above the ankles changes, knee angle is invisible
  const pose = (hipHeight: number): Landmark[] => {
    const lm = emptyPose()
    const set = (i: number, x: number, y: number) => (lm[i] = { x, y, visibility: 0.99 })
    set(27, 0.42, 0.9); set(28, 0.58, 0.9)
    set(25, 0.42, 0.7); set(26, 0.58, 0.7)
    set(23, 0.45, 0.9 - hipHeight); set(24, 0.55, 0.9 - hipHeight)
    set(11, 0.44, 0.9 - hipHeight - 0.25); set(12, 0.56, 0.9 - hipHeight - 0.25)
    return lm
  }
  it('counts deep squats filmed from the front', () => {
    const a = new SquatAnalyzer()
    for (const { t, v } of wave(0.42, 0.22, 5, 2000, 800, 0.006)) a.step({ t, pose: pose(v), aspect: 1 })
    const s = a.summary()
    expect(s.reps).toBe(5)
    expect(s.issues.depth ?? 0).toBe(0)
  })
  it('still counts after you walked back from the phone (after a rest)', () => {
    const a = new SquatAnalyzer()
    let t = 0
    // close to the phone you look much bigger: hip-to-ankle 0.7 instead of 0.42, then you walk back
    for (let k = 0; k < 45; k++, t += 33) a.step({ t, pose: pose(0.7 - (k / 45) * 0.28 + Math.sin(k) * 0.01), aspect: 1 })
    for (const { t: dt, v } of wave(0.42, 0.22, 5, 2000, 900, 0.006)) a.step({ t: t + dt, pose: pose(v), aspect: 1 })
    expect(a.summary().reps).toBe(5)
  })
  it('flags shallow squats', () => {
    const a = new SquatAnalyzer()
    for (const { t, v } of wave(0.42, 0.31, 4, 2000, 800, 0.004)) a.step({ t, pose: pose(v), aspect: 1 })
    expect(a.summary().reps).toBe(4)
    expect(a.summary().issues.depth).toBe(4)
  })
})

describe('GenericAnalyzer', () => {
  it('finds the moving joint by itself (biceps curl)', () => {
    const a = new GenericAnalyzer('upper')
    const pose = (elbow: number): Landmark[] => {
      const lm = emptyPose()
      const set = (i: number, x: number, y: number) => (lm[i] = { x, y, visibility: 0.99 })
      set(11, 0.45, 0.35); set(12, 0.55, 0.35); set(23, 0.46, 0.6); set(24, 0.54, 0.6)
      set(13, 0.45, 0.48); set(14, 0.55, 0.48)
      // forearms rotate around the elbows
      const r = ((180 - elbow) * Math.PI) / 180
      set(15, 0.45 + 0.12 * Math.sin(r) * 0.2, 0.48 + 0.12 * Math.cos(r))
      set(16, 0.55 - 0.12 * Math.sin(r) * 0.2, 0.48 + 0.12 * Math.cos(r))
      return lm
    }
    for (const { t, v } of wave(170, 40, 8, 1500, 1000, 4)) a.step({ t, pose: pose(v), aspect: 1 })
    expect(a.summary().reps).toBeGreaterThanOrEqual(7)
    expect(a.summary().reps).toBeLessThanOrEqual(8)
    expect(a.locked).toMatch(/elbow|wrist/)
  })
})

// ---------------- not counting setup and stopping ----------------
const shift = (lm: Landmark[], dx: number) => lm.map((l) => ({ ...l, x: l.x + dx }))

describe('setup and stopping are not counted', () => {
  it('ignores arm movement while walking into position', () => {
    const a = new PushupSideAnalyzer()
    let t = 0
    // walking in and getting down: body moves through the picture, arms bend and stretch
    for (let k = 0; k < 75; k++, t += 33) a.step({ t, pose: shift(pushupPose(k % 25 < 12 ? 70 : 172), 0.4 - k * 0.0053), aspect: 1 })
    for (const { t: dt, v } of wave(172, 80, 5, 1600, 900, 3)) a.step({ t: t + dt, pose: pushupPose(v), aspect: 1 })
    expect(a.summary().reps).toBe(5)
  })

  it('ignores positioning the elbows on the bench', () => {
    const a = new GenericAnalyzer('upper')
    const pose = (elbow: number): Landmark[] => {
      const lm = emptyPose()
      const set = (i: number, x: number, y: number) => (lm[i] = { x, y, visibility: 0.99 })
      set(11, 0.45, 0.35); set(12, 0.55, 0.35); set(23, 0.46, 0.6); set(24, 0.54, 0.6)
      set(13, 0.45, 0.48); set(14, 0.55, 0.48)
      const r = ((180 - elbow) * Math.PI) / 180
      set(15, 0.45 + 0.12 * Math.sin(r) * 0.2, 0.48 + 0.12 * Math.cos(r))
      set(16, 0.55 - 0.12 * Math.sin(r) * 0.2, 0.48 + 0.12 * Math.cos(r))
      return lm
    }
    let t = 0
    const feed = (v: number) => { a.step({ t, pose: pose(v), aspect: 1 }); t += 33 }
    for (let k = 0; k < 30; k++) feed(170)
    // small adjustment: elbows bend a little and back
    for (let p = 0; p < 900; p += 33) feed(170 - 72 * (1 - Math.cos((p / 900) * 2 * Math.PI)) / 2)
    for (let k = 0; k < 20; k++) feed(170)
    for (const { v } of wave(170, 40, 6, 1500, 600, 3)) feed(v)
    expect(a.summary().reps).toBe(6)
    expect(a.summary().ignored).toBeGreaterThanOrEqual(1)
  })

  it('takes back a rep when you walk out of the picture to stop', () => {
    const a = new PushupSideAnalyzer()
    let t = 0
    for (const { t: dt, v } of wave(172, 80, 5, 1600, 900, 3)) a.step({ t: (t = dt), pose: pushupPose(v), aspect: 1 })
    // stand up: arms bend once more on the way, then you leave the picture
    for (const v of [150, 120, 100, 90, 110, 140, 160, 172, 172]) a.step({ t: (t += 100), pose: shift(pushupPose(v), (t % 1000) / 4000), aspect: 1 })
    let undone = false
    for (let k = 0; k < 10; k++) undone = a.step({ t: (t += 100), pose: undefined, aspect: 1 }).undo || undone
    expect(undone).toBe(true)
    expect(a.summary().reps).toBe(5)
  })
})

describe('more exercises', () => {
  it('counts jumping jacks and flags half arm movement', () => {
    const pose = (open: number, armReach = 1): Landmark[] => {
      const lm = emptyPose()
      const set = (i: number, x: number, y: number) => (lm[i] = { x, y, visibility: 0.99 })
      set(11, 0.45, 0.35); set(12, 0.55, 0.35); set(23, 0.46, 0.6); set(24, 0.54, 0.6)
      const wy = 0.62 - open * armReach * 0.55
      set(15, 0.4 - open * 0.1, wy); set(16, 0.6 + open * 0.1, wy)
      set(27, 0.47 - open * 0.1, 0.95); set(28, 0.53 + open * 0.1, 0.95)
      return lm
    }
    const a = new JackAnalyzer()
    for (const { t, v } of wave(0, 1, 6, 900, 900, 0.02)) a.step({ t, pose: pose(Math.max(0, v)), aspect: 1 })
    expect(a.summary().reps).toBe(6)
    expect(a.summary().issues.arms_up ?? 0).toBe(0)
    const b = new JackAnalyzer()
    for (const { t, v } of wave(0, 1, 4, 900, 900, 0.02)) b.step({ t, pose: pose(Math.max(0, v), 0.55), aspect: 1 })
    expect(b.summary().issues.arms_up).toBe(4)
  })

  it('counts sit-ups from the side', () => {
    const pose = (deg: number): Landmark[] => {
      const lm = emptyPose()
      const r = (deg * Math.PI) / 180
      const set = (i: number, x: number, y: number) => (lm[i] = { x, y, visibility: 0.99 })
      set(23, 0.5, 0.8); set(25, 0.65, 0.65); set(27, 0.8, 0.8)
      set(11, 0.5 - 0.25 * Math.cos(r), 0.8 - 0.25 * Math.sin(r))
      set(13, 0.5 - 0.22 * Math.cos(r), 0.75 - 0.22 * Math.sin(r))
      set(15, 0.5 - 0.2 * Math.cos(r), 0.72 - 0.2 * Math.sin(r))
      return lm
    }
    const a = new SitupAnalyzer()
    for (const { t, v } of wave(5, 70, 5, 2000, 900, 2)) a.step({ t, pose: pose(v), aspect: 1 })
    expect(a.summary().reps).toBeGreaterThanOrEqual(4)
    expect(a.summary().reps).toBeLessThanOrEqual(5)
  })
})

describe('counting is robust', () => {
  it('ignores a single glitched frame', () => {
    const a = new PushupSideAnalyzer()
    let t = 0
    for (const { t: dt, v } of wave(172, 80, 3, 1600, 900, 3)) a.step({ t: (t = dt), pose: pushupPose(v), aspect: 1 })
    // top position, one frame where the model reports a bent elbow
    for (let k = 0; k < 30; k++) a.step({ t: (t += 33), pose: pushupPose(k === 15 ? 70 : 172), aspect: 1 })
    expect(a.summary().reps).toBe(3)
  })
  it('keeps a rep when tracking drops out for a moment', () => {
    const a = new PushupSideAnalyzer()
    let t = 0
    for (const { t: dt, v } of wave(172, 80, 4, 1600, 900, 3)) {
      t = dt
      // ~200 ms without a body right after the 2nd rep
      const gone = t > 900 + 1600 * 2 && t < 900 + 1600 * 2 + 200
      a.step({ t, pose: gone ? undefined : pushupPose(v), aspect: 1 })
    }
    expect(a.summary().reps).toBe(4)
  })
  it('counts the first rep right after the countdown when you were still during it', () => {
    const a = new PushupSideAnalyzer()
    for (let t = 0; t < 1500; t += 33) a.observe({ t, pose: pushupPose(172), aspect: 1 })
    // no rest after "Los": straight into the first rep
    for (const { t, v } of wave(172, 80, 3, 1600, 0, 2)) a.step({ t: 1500 + t, pose: pushupPose(v), aspect: 1 })
    expect(a.summary().reps).toBe(3)
  })
  it('face mode: losing the face close to the camera still counts the rep', () => {
    const a = new PushupFaceAnalyzer()
    for (const { t, v } of wave(0.2, 0.4, 5, 1600, 1200, 0.003)) a.step({ t, face: v > 0.3 ? undefined : { width: v }, aspect: 1 })
    expect(a.summary().reps).toBe(5)
  })
})
