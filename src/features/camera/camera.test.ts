import { describe, expect, it } from 'vitest'
import { AdaptiveCounter, ThresholdCounter } from './counter'
import { GenericAnalyzer, PushupFaceAnalyzer, PushupSideAnalyzer, SquatAnalyzer } from './analyzers'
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
    for (const { t, v } of wave(172, 80, 5, 1600, 800, 3)) a.process({ t, pose: pushupPose(v), aspect: 1 })
    const s = a.summary()
    expect(s.reps).toBe(5)
    expect(s.score).toBe(100)
  })
  it('flags a sagging hip and shallow reps', () => {
    const a = new PushupSideAnalyzer()
    for (const { t, v } of wave(172, 108, 4)) a.process({ t, pose: pushupPose(v, 0.08), aspect: 1 })
    const s = a.summary()
    expect(s.reps).toBe(4)
    expect(s.issues.hips_sag).toBe(4)
    expect(s.issues.depth).toBe(4)
  })
})

describe('PushupFaceAnalyzer', () => {
  it('calibrates the top position and counts by face size', () => {
    const a = new PushupFaceAnalyzer()
    for (const { t, v } of wave(0.2, 0.36, 6, 1600, 1200, 0.004)) a.process({ t, face: { width: v }, aspect: 1 })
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
    for (const { t, v } of wave(0.42, 0.22, 5, 2000, 800, 0.006)) a.process({ t, pose: pose(v), aspect: 1 })
    const s = a.summary()
    expect(s.reps).toBe(5)
    expect(s.issues.depth ?? 0).toBe(0)
  })
  it('flags shallow squats', () => {
    const a = new SquatAnalyzer()
    for (const { t, v } of wave(0.42, 0.31, 4, 2000, 800, 0.004)) a.process({ t, pose: pose(v), aspect: 1 })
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
    for (const { t, v } of wave(170, 40, 8, 1500, 1000, 4)) a.process({ t, pose: pose(v), aspect: 1 })
    expect(a.summary().reps).toBeGreaterThanOrEqual(7)
    expect(a.summary().reps).toBeLessThanOrEqual(8)
    expect(a.locked).toMatch(/elbow|wrist/)
  })
})
