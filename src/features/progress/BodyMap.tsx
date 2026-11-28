import type { Region } from './stats'

/**
 * Simplified front and back body silhouette. Each muscle region is filled
 * with the accent colour, stronger the more sets it got.
 */
type Shape = { r: Region | null; x: number; y: number; w: number; h: number; rx?: number; ellipse?: boolean }

const FRONT: Shape[] = [
  { r: null, x: 46, y: 6, w: 28, h: 30, ellipse: true },
  { r: null, x: 53, y: 34, w: 14, h: 10, rx: 4 },
  { r: 'shoulders', x: 25, y: 46, w: 21, h: 19, ellipse: true },
  { r: 'shoulders', x: 74, y: 46, w: 21, h: 19, ellipse: true },
  { r: 'chest', x: 42, y: 48, w: 18, h: 24, rx: 7 },
  { r: 'chest', x: 60, y: 48, w: 18, h: 24, rx: 7 },
  { r: 'biceps', x: 22, y: 66, w: 12, h: 28, rx: 6 },
  { r: 'biceps', x: 86, y: 66, w: 12, h: 28, rx: 6 },
  { r: 'forearms', x: 18, y: 96, w: 11, h: 30, rx: 5 },
  { r: 'forearms', x: 91, y: 96, w: 11, h: 30, rx: 5 },
  { r: null, x: 15, y: 127, w: 11, h: 14, rx: 5 },
  { r: null, x: 94, y: 127, w: 11, h: 14, rx: 5 },
  { r: 'abs', x: 46, y: 74, w: 28, h: 42, rx: 8 },
  { r: 'adductors', x: 53, y: 120, w: 14, h: 26, rx: 6 },
  { r: 'quads', x: 39, y: 118, w: 17, h: 62, rx: 8 },
  { r: 'quads', x: 64, y: 118, w: 17, h: 62, rx: 8 },
  { r: null, x: 42, y: 184, w: 13, h: 52, rx: 6 },
  { r: null, x: 65, y: 184, w: 13, h: 52, rx: 6 },
]

const BACK: Shape[] = [
  { r: null, x: 46, y: 6, w: 28, h: 30, ellipse: true },
  { r: 'traps', x: 44, y: 36, w: 32, h: 18, rx: 8 },
  { r: 'shoulders', x: 25, y: 46, w: 21, h: 19, ellipse: true },
  { r: 'shoulders', x: 74, y: 46, w: 21, h: 19, ellipse: true },
  { r: 'lats', x: 38, y: 58, w: 15, h: 42, rx: 7 },
  { r: 'lats', x: 67, y: 58, w: 15, h: 42, rx: 7 },
  { r: 'middleback', x: 53, y: 56, w: 14, h: 30, rx: 5 },
  { r: 'lowerback', x: 49, y: 88, w: 22, h: 22, rx: 6 },
  { r: 'triceps', x: 22, y: 66, w: 12, h: 28, rx: 6 },
  { r: 'triceps', x: 86, y: 66, w: 12, h: 28, rx: 6 },
  { r: 'forearms', x: 18, y: 96, w: 11, h: 30, rx: 5 },
  { r: 'forearms', x: 91, y: 96, w: 11, h: 30, rx: 5 },
  { r: null, x: 15, y: 127, w: 11, h: 14, rx: 5 },
  { r: null, x: 94, y: 127, w: 11, h: 14, rx: 5 },
  { r: 'glutes', x: 40, y: 112, w: 20, h: 24, rx: 9 },
  { r: 'glutes', x: 60, y: 112, w: 20, h: 24, rx: 9 },
  { r: 'hamstrings', x: 40, y: 138, w: 16, h: 44, rx: 7 },
  { r: 'hamstrings', x: 64, y: 138, w: 16, h: 44, rx: 7 },
  { r: 'calves', x: 42, y: 186, w: 14, h: 42, rx: 7 },
  { r: 'calves', x: 64, y: 186, w: 14, h: 42, rx: 7 },
]

export const REGION_DE: Record<Region, string> = {
  chest: 'Brust',
  shoulders: 'Schultern',
  biceps: 'Bizeps',
  forearms: 'Unterarme',
  abs: 'Bauch',
  quads: 'Oberschenkel vorne',
  adductors: 'Adduktoren',
  traps: 'Nacken',
  lats: 'Latissimus',
  middleback: 'Oberer Rücken',
  lowerback: 'Unterer Rücken',
  triceps: 'Trizeps',
  glutes: 'Po',
  hamstrings: 'Oberschenkel hinten',
  calves: 'Waden',
}

function Figure({ shapes, load, max, label }: { shapes: Shape[]; load: Partial<Record<Region, number>>; max: number; label: string }) {
  return (
    <figure className="flex flex-col items-center">
      <svg viewBox="0 0 120 240" className="h-56 w-auto" role="img" aria-label={label}>
        {shapes.map((s, i) => {
          const v = s.r ? Math.min(1, (load[s.r] ?? 0) / max) : 0
          const fill = s.r && v > 0 ? `color-mix(in srgb, var(--color-ember) ${Math.round(25 + v * 75)}%, var(--fill))` : 'var(--fill)'
          return s.ellipse ? (
            <ellipse key={i} cx={s.x + s.w / 2} cy={s.y + s.h / 2} rx={s.w / 2} ry={s.h / 2} fill={fill}>
              {s.r && <title>{`${REGION_DE[s.r]}: ${load[s.r] ?? 0} Sätze`}</title>}
            </ellipse>
          ) : (
            <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx ?? 4} fill={fill}>
              {s.r && <title>{`${REGION_DE[s.r]}: ${load[s.r] ?? 0} Sätze`}</title>}
            </rect>
          )
        })}
      </svg>
      <figcaption className="mt-1 text-[13px] text-[color:var(--ink-2)]">{label}</figcaption>
    </figure>
  )
}

export function BodyMap({ load, max }: { load: Partial<Record<Region, number>>; max: number }) {
  return (
    <div className="flex justify-center gap-6 py-4">
      <Figure shapes={FRONT} load={load} max={max} label="Vorne" />
      <Figure shapes={BACK} load={load} max={max} label="Hinten" />
    </div>
  )
}
