// Posture check from body landmarks (MediaPipe pose, normalised 0..1 image coordinates).
// Side view: plumb line through the ankle → head, shoulders, hips and knees should stack above it.
// Front view: shoulders, hips and head should be level and centred over the feet.

export interface P {
  x: number
  y: number
  visibility?: number
}

export type View = 'side' | 'front'

export interface Finding {
  id: 'head' | 'shoulders' | 'hips' | 'knees' | 'shoulderTilt' | 'hipTilt' | 'headTilt' | 'shift'
  title: string
  detail: string
  /** 1 = slight, 2 = clear */
  severity: 1 | 2
  value: string
  fixes: FixId[]
}

export type FixId = 'chinTuck' | 'wallAngel' | 'pecStretch' | 'pullApart' | 'thoracic' | 'hipFlexor' | 'gluteBridge' | 'deadBug' | 'calfRaise' | 'sidePlank' | 'suitcase' | 'neckStretch'

export const FIXES: Record<FixId, { name: string; dose: string; how: string }> = {
  chinTuck: { name: 'Chin Tucks', dose: '2× 10, je 3 Sek. halten', how: 'Kinn gerade nach hinten schieben (Doppelkinn), Blick bleibt geradeaus.' },
  wallAngel: { name: 'Wandengel', dose: '2× 10 langsam', how: 'Rücken, Hinterkopf und Arme an der Wand, Arme wie ein Schneeengel hoch und runter.' },
  pecStretch: { name: 'Brustdehnung im Türrahmen', dose: '2× 30 Sek. pro Seite', how: 'Unterarm an den Türrahmen, Körper langsam nach vorne drehen, bis die Brust zieht.' },
  pullApart: { name: 'Band Pull-Aparts', dose: '3× 15', how: 'Band auf Schulterhöhe auseinanderziehen, Schulterblätter zusammen. Ohne Band: Reverse Flys im Stehen.' },
  thoracic: { name: 'Brustwirbelsäule strecken', dose: '10× langsam', how: 'Über eine Stuhllehne oder Faszienrolle nach hinten lehnen, Hände am Hinterkopf.' },
  hipFlexor: { name: 'Hüftbeuger dehnen', dose: '2× 30 Sek. pro Seite', how: 'Halber Kniestand, Po anspannen und Becken leicht nach vorne schieben.' },
  gluteBridge: { name: 'Glute Bridge', dose: '3× 12, oben 2 Sek. halten', how: 'Rückenlage, Füsse aufgestellt, Becken hoch, bis Knie, Hüfte und Schultern eine Linie bilden.' },
  deadBug: { name: 'Dead Bug', dose: '3× 8 pro Seite', how: 'Rückenlage, unterer Rücken bleibt am Boden, Gegenarm und -bein langsam strecken.' },
  calfRaise: { name: 'Knie locker, Wadenheben', dose: '3× 15', how: 'Im Stehen die Knie nicht ganz durchdrücken. Wadenheben mit leicht gebeugten Knien.' },
  sidePlank: { name: 'Seitstütz', dose: '3× 20–30 Sek. pro Seite', how: 'Schwächere Seite zuerst, Körper in einer Linie.' },
  suitcase: { name: 'Einarmiges Tragen', dose: '3× 30 m pro Seite', how: 'Gewicht in einer Hand tragen, ohne zur Seite zu kippen. Schultern bleiben gerade.' },
  neckStretch: { name: 'Nacken seitlich dehnen', dose: '2× 20 Sek. pro Seite', how: 'Ohr Richtung Schulter, die andere Schulter bleibt unten.' },
}

/** A good daily routine when nothing stands out. */
export const MAINTAIN: FixId[] = ['chinTuck', 'wallAngel', 'hipFlexor', 'pullApart']

const vis = (p: P | undefined) => p?.visibility ?? 1

/** What to change so the measurement works (or null when the position is right). */
export function positionHint(lm: P[] | undefined, view: View): string | null {
  if (!lm) return 'Stell dich ganz ins Bild, ca. 2–3 m entfernt'
  const head = view === 'side' ? Math.max(vis(lm[7]), vis(lm[8])) : vis(lm[0])
  if (head < 0.5 || Math.max(vis(lm[27]), vis(lm[28])) < 0.4 || lm[0].y < 0.02) return 'Kopf bis Füsse müssen im Bild sein'
  if (Math.max(lm[27].y, lm[28].y) > 0.98) return 'Etwas weiter weg, die Füsse sind am Rand'
  const shoulderW = Math.abs(lm[11].x - lm[12].x)
  if (view === 'side') return shoulderW > 0.07 ? 'Dreh dich ganz seitlich zur Kamera' : null
  if (shoulderW < 0.08) return 'Gerade zur Kamera drehen'
  return null
}

/** Median of several frames per landmark: steadier than a single photo. */
export function averagePose(frames: P[][]): P[] {
  const n = frames[0]?.length ?? 0
  const med = (a: number[]) => {
    const s = [...a].sort((x, y) => x - y)
    return s[Math.floor(s.length / 2)]
  }
  return Array.from({ length: n }, (_, i) => ({
    x: med(frames.map((f) => f[i].x)),
    y: med(frames.map((f) => f[i].y)),
    visibility: med(frames.map((f) => f[i].visibility ?? 1)),
  }))
}

const pct = (v: number) => `${Math.round(v * 100)} %`
const deg = (v: number) => `${Math.round(v * 10) / 10}°`

/**
 * Side view. aspect = image width / height (x and y are normalised separately).
 * Offsets are measured in body heights, forward = the way the nose points.
 */
export function analyzeSide(lm: P[], aspect: number, heightCm = 175): { findings: Finding[]; metrics: Record<string, number> } {
  const left = [7, 11, 23, 25, 27].reduce((a, i) => a + vis(lm[i]), 0)
  const right = [8, 12, 24, 26, 28].reduce((a, i) => a + vis(lm[i]), 0)
  const [ear, sh, hip, knee, ank] = (left >= right ? [7, 11, 23, 25, 27] : [8, 12, 24, 26, 28]).map((i) => ({ x: lm[i].x * aspect, y: lm[i].y }))
  const nose = { x: lm[0].x * aspect, y: lm[0].y }
  const f = Math.sign(nose.x - ear.x) || 1
  const H = Math.max(0.2, ank.y - Math.min(ear.y, nose.y)) * 1.06 // ear → ankle is ~94 % of body height
  const fwd = (a: { x: number }, b: { x: number }) => (f * (a.x - b.x)) / H

  const head = fwd(ear, sh)
  const shoulders = fwd(sh, hip)
  const hips = fwd(hip, ank)
  // knee relative to the straight line hip → ankle (negative = pushed back)
  const t = (knee.y - hip.y) / Math.max(1e-3, ank.y - hip.y)
  const knees = (f * (knee.x - (hip.x + (ank.x - hip.x) * t))) / H
  const cm = (v: number) => `${Math.round(v * heightCm)} cm`

  const findings: Finding[] = []
  if (head > 0.035)
    findings.push({
      id: 'head',
      title: 'Kopf nach vorne',
      detail: `Dein Ohr ist etwa ${cm(head)} vor der Schulter. Typisch vom vielen Sitzen und Handy. Das belastet den Nacken.`,
      severity: head > 0.06 ? 2 : 1,
      value: cm(head),
      fixes: ['chinTuck', 'wallAngel', 'neckStretch'],
    })
  if (shoulders > 0.03)
    findings.push({
      id: 'shoulders',
      title: 'Runde Schultern',
      detail: `Die Schultern stehen etwa ${cm(shoulders)} vor der Hüfte. Brust ist oft verkürzt, der obere Rücken zu schwach.`,
      severity: shoulders > 0.055 ? 2 : 1,
      value: cm(shoulders),
      fixes: ['pecStretch', 'pullApart', 'thoracic'],
    })
  if (hips > 0.06)
    findings.push({
      id: 'hips',
      title: 'Becken nach vorne geschoben',
      detail: `Die Hüfte steht etwa ${cm(hips)} vor den Knöcheln (Hohlkreuz oder „Sway Back“). Bauch und Po stabilisieren das Becken.`,
      severity: hips > 0.09 ? 2 : 1,
      value: cm(hips),
      fixes: ['hipFlexor', 'gluteBridge', 'deadBug'],
    })
  if (knees < -0.02)
    findings.push({
      id: 'knees',
      title: 'Knie durchgedrückt',
      detail: 'Die Knie stehen hinter der Linie von Hüfte zu Fuss. Das belastet Knie und unteren Rücken.',
      severity: knees < -0.035 ? 2 : 1,
      value: cm(-knees),
      fixes: ['calfRaise', 'gluteBridge'],
    })
  return { findings, metrics: { head, shoulders, hips, knees } }
}

/** Front view: tilt of shoulders, hips and head, sideways shift of the upper body. */
export function analyzeFront(lm: P[], aspect: number): { findings: Finding[]; metrics: Record<string, number> } {
  const pt = (i: number) => ({ x: lm[i].x * aspect, y: lm[i].y })
  // positive = the person's right side (landmark 12/24/8) sits lower in the image
  const tilt = (l: number, r: number) => {
    const a = pt(l)
    const b = pt(r)
    return (Math.atan2(b.y - a.y, Math.abs(a.x - b.x)) * 180) / Math.PI
  }
  const shoulderTilt = tilt(11, 12)
  const hipTilt = tilt(23, 24)
  const headTilt = tilt(7, 8)
  const shW = Math.abs(pt(11).x - pt(12).x)
  const mid = (a: number, b: number) => (pt(a).x + pt(b).x) / 2
  const shift = (mid(11, 12) - mid(27, 28)) / Math.max(1e-3, shW)
  const side = (v: number) => (v > 0 ? 'rechte' : 'linke')

  const findings: Finding[] = []
  if (Math.abs(shoulderTilt) > 2)
    findings.push({
      id: 'shoulderTilt',
      title: 'Schultern ungleich hoch',
      detail: `Die ${side(shoulderTilt)} Schulter steht tiefer (${deg(Math.abs(shoulderTilt))}). Oft von einseitigem Tragen oder einer stärkeren Seite.`,
      severity: Math.abs(shoulderTilt) > 4 ? 2 : 1,
      value: deg(Math.abs(shoulderTilt)),
      fixes: ['suitcase', 'sidePlank', 'neckStretch'],
    })
  if (Math.abs(hipTilt) > 2)
    findings.push({
      id: 'hipTilt',
      title: 'Becken schief',
      detail: `Die ${side(hipTilt)} Hüfte steht tiefer (${deg(Math.abs(hipTilt))}). Kann vom Stehen auf einem Bein kommen. Bleibt es, lass es abklären.`,
      severity: Math.abs(hipTilt) > 4 ? 2 : 1,
      value: deg(Math.abs(hipTilt)),
      fixes: ['sidePlank', 'gluteBridge', 'hipFlexor'],
    })
  if (Math.abs(headTilt) > 3)
    findings.push({
      id: 'headTilt',
      title: 'Kopf zur Seite geneigt',
      detail: `Der Kopf kippt leicht zur ${side(headTilt) === 'rechte' ? 'rechten' : 'linken'} Seite (${deg(Math.abs(headTilt))}).`,
      severity: Math.abs(headTilt) > 6 ? 2 : 1,
      value: deg(Math.abs(headTilt)),
      fixes: ['neckStretch', 'chinTuck'],
    })
  if (Math.abs(shift) > 0.12)
    findings.push({
      id: 'shift',
      title: 'Oberkörper zur Seite verschoben',
      detail: `Der Oberkörper steht nicht mittig über den Füssen (${pct(Math.abs(shift))} der Schulterbreite). Gewicht gleichmässig auf beide Füsse verteilen.`,
      severity: Math.abs(shift) > 0.2 ? 2 : 1,
      value: pct(Math.abs(shift)),
      fixes: ['suitcase', 'sidePlank'],
    })
  return { findings, metrics: { shoulderTilt, hipTilt, headTilt, shift } }
}

export function score(findings: Finding[]): number {
  return Math.max(0, Math.min(100, 100 - findings.reduce((a, f) => a + (f.severity === 2 ? 18 : 8), 0)))
}

export const scoreLabel = (s: number) => (s >= 90 ? 'Sehr gute Haltung' : s >= 75 ? 'Gute Haltung' : s >= 55 ? 'Ausbaufähig' : 'Deutlich ausbaufähig')

/** Daily routine: the fixes for what was found (worst first), or a maintenance set. Max 5 exercises. */
export function routine(findings: Finding[]): FixId[] {
  if (!findings.length) return MAINTAIN
  const out: FixId[] = []
  for (const f of [...findings].sort((a, b) => b.severity - a.severity)) for (const x of f.fixes) if (!out.includes(x)) out.push(x)
  return out.slice(0, 5)
}
