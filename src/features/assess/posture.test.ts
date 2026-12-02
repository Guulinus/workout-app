import { describe, expect, it } from 'vitest'
import { MAINTAIN, analyzeFront, analyzeSide, averagePose, positionHint, routine, score, type P } from './posture'

/** 33 landmarks, everything visible, filled from a small map. */
function body(points: Record<number, [number, number]>, vis: Record<number, number> = {}): P[] {
  return Array.from({ length: 33 }, (_, i) => ({ x: points[i]?.[0] ?? 0.5, y: points[i]?.[1] ?? 0.5, visibility: vis[i] ?? 1 }))
}

// side view, facing right (nose right of the ear), aspect 1
const straightSide = body({ 0: [0.53, 0.12], 7: [0.5, 0.12], 11: [0.5, 0.25], 23: [0.5, 0.5], 25: [0.5, 0.7], 27: [0.5, 0.9] }, { 8: 0.1, 12: 0.1, 24: 0.1, 26: 0.1, 28: 0.1 })

describe('posture', () => {
  it('finds nothing on a straight side view', () => {
    const r = analyzeSide(straightSide, 1)
    expect(r.findings).toEqual([])
    expect(score(r.findings)).toBe(100)
    expect(routine(r.findings)).toEqual(MAINTAIN)
  })

  it('detects a forward head and rounded shoulders, in the direction the person faces', () => {
    const fwd = straightSide.map((p) => ({ ...p }))
    fwd[7] = { x: 0.58, y: 0.12, visibility: 1 } // ear ~5 % of body height ahead of the shoulder
    fwd[0] = { x: 0.61, y: 0.12, visibility: 1 }
    fwd[11] = { x: 0.535, y: 0.25, visibility: 1 } // shoulder ahead of the hip
    const ids = analyzeSide(fwd, 1).findings.map((f) => f.id)
    expect(ids).toContain('head')
    expect(ids).toContain('shoulders')
    // mirrored (facing left): same result
    const mirrored = fwd.map((p) => ({ ...p, x: 1 - p.x }))
    expect(analyzeSide(mirrored, 1).findings.map((f) => f.id)).toEqual(ids)
  })

  it('detects locked knees', () => {
    const k = straightSide.map((p) => ({ ...p }))
    k[25] = { x: 0.47, y: 0.7, visibility: 1 }
    expect(analyzeSide(k, 1).findings.map((f) => f.id)).toEqual(['knees'])
  })

  it('front view: level is fine, a dropped right shoulder is found', () => {
    const level = body({ 0: [0.5, 0.1], 7: [0.47, 0.1], 8: [0.53, 0.1], 11: [0.6, 0.25], 12: [0.4, 0.25], 23: [0.56, 0.5], 24: [0.44, 0.5], 27: [0.56, 0.9], 28: [0.44, 0.9] })
    expect(analyzeFront(level, 1).findings).toEqual([])
    const tilted = level.map((p) => ({ ...p }))
    tilted[12] = { x: 0.4, y: 0.262, visibility: 1 } // ~3.4°
    const f = analyzeFront(tilted, 1).findings
    expect(f.map((x) => x.id)).toEqual(['shoulderTilt'])
    expect(f[0].detail).toContain('rechte')
    expect(score(f)).toBe(92)
  })

  it('checks the position and averages frames', () => {
    expect(positionHint(undefined, 'side')).toMatch(/ganz ins Bild/)
    expect(positionHint(straightSide, 'side')).toBeNull()
    const avg = averagePose([straightSide, straightSide.map((p) => ({ ...p, x: p.x + 0.01 })), straightSide.map((p) => ({ ...p, x: p.x + 0.5 }))])
    expect(avg[11].x).toBeCloseTo(0.51)
  })
})
