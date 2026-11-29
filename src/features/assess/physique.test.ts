import { describe, expect, it } from 'vitest'
import { analyze, ellipse, levelOf, limbWidth, measureFront, measureSide, regionLevels, runAt, type Mask, type Pt } from './physique'

/** Paint a simple person: head, torso, arms hanging a bit away from the body, two legs. */
function figure(o: { armL?: number; armR?: number; shoulder?: number; waist?: number; thigh?: number } = {}) {
  const w = 400
  const h = 800
  const data = new Float32Array(w * h)
  const rect = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) data[y * w + x] = 1
  }
  const sh = o.shoulder ?? 120
  const wa = o.waist ?? 80
  const cx = 200
  rect(cx - 25, 40, cx + 25, 110) // head
  rect(cx - 12, 110, cx + 12, 130) // neck
  rect(cx - sh / 2, 130, cx + sh / 2, 185) // shoulders (deltoids)
  rect(cx - wa / 2, 185, cx + wa / 2, 330) // torso down to the hips
  rect(cx - 55, 330, cx + 55, 380) // hips
  const aL = o.armL ?? 30
  const aR = o.armR ?? 30
  rect(cx - sh / 2 - 10 - aL, 140, cx - sh / 2 - 10, 360) // left arm (image left)
  rect(cx + sh / 2 + 10, 140, cx + sh / 2 + 10 + aR, 360) // right arm
  const t = o.thigh ?? 44
  rect(cx - 50, 380, cx - 50 + t, 760) // legs
  rect(cx + 50 - t, 380, cx + 50, 760)
  const m: Mask = { data, w, h }
  const P = (x: number, y: number): Pt => ({ x: x / w, y: y / h, visibility: 1 })
  const lm: Pt[] = Array.from({ length: 33 }, () => P(cx, 400))
  lm[0] = P(cx, 80)
  lm[11] = P(cx - sh / 2 - 10 - aL / 2, 150); lm[12] = P(cx + sh / 2 + 10 + aR / 2, 150)
  lm[13] = P(cx - sh / 2 - 10 - aL / 2, 250); lm[14] = P(cx + sh / 2 + 10 + aR / 2, 250)
  lm[15] = P(cx - sh / 2 - 10 - aL / 2, 350); lm[16] = P(cx + sh / 2 + 10 + aR / 2, 350)
  lm[23] = P(cx - 50 + t / 2, 360); lm[24] = P(cx + 50 - t / 2, 360)
  lm[25] = P(cx - 50 + t / 2, 560); lm[26] = P(cx + 50 - t / 2, 560)
  lm[27] = P(cx - 50 + t / 2, 740); lm[28] = P(cx + 50 - t / 2, 740)
  for (const i of [29, 30, 31, 32]) lm[i] = P(cx, 760)
  return { m, lm }
}

describe('mask geometry', () => {
  it('measures runs and limb widths', () => {
    const { m } = figure()
    expect(runAt(m, 200, 200)).toBe(80)
    expect(limbWidth(m, { x: 105, y: 150 }, { x: 105, y: 350 }, 0.5, 100)).toBe(30)
    expect(ellipse(30, 30)).toBeCloseTo(Math.PI * 30, 3)
  })
})

describe('front measurement', () => {
  it('finds shoulders, waist and limbs', () => {
    const { m, lm } = figure()
    const f = measureFront(m, lm)
    expect(f.heightPx).toBeGreaterThan(700)
    expect(f.waist).toBe(80)
    expect(f.armL).toBe(30)
    expect(f.armR).toBe(30)
    expect(f.thighL).toBe(44)
    expect(f.warnings).toEqual([])
  })
  it('detects a thinner arm on one side', () => {
    const { m, lm } = figure({ armL: 26, armR: 30 })
    const r = analyze({ front: measureFront(m, lm), heightCm: 180, sex: 'male' })
    expect(r.cm.armL).toBeLessThan(r.cm.armR)
    expect(r.findings.some((x) => x.startsWith('Oberarme: die linke Seite'))).toBe(true)
  })
  it('rates and colours the body', () => {
    const { m, lm } = figure()
    const r = analyze({ front: measureFront(m, lm), side: measureSide(m, lm), heightCm: 180, sex: 'male' })
    expect(Object.values(r.levels).every((v) => v! >= 1 && v! <= 5)).toBe(true)
    expect(regionLevels(r.levels).biceps).toBe(r.levels.arms)
    expect(r.priorities.length).toBeGreaterThan(0)
  })
})

describe('levels', () => {
  it('maps values to 1–5', () => {
    const ref: [number, number, number, number] = [1, 2, 3, 4]
    expect([0.5, 1, 2.5, 3.5, 9].map((v) => levelOf(v, ref))).toEqual([1, 2, 3, 4, 5])
  })
})

describe('plausibility', () => {
  it('drops a limb width that runs across the body', () => {
    const { m, lm } = figure()
    // pretend the left elbow sits in front of the torso
    lm[11] = { x: 0.5, y: 150 / 800, visibility: 1 }
    lm[13] = { x: 0.5, y: 300 / 800, visibility: 1 }
    const f = measureFront(m, lm)
    expect(f.armL).toBe(0)
    expect(f.warnings.length).toBeGreaterThan(0)
  })
})
