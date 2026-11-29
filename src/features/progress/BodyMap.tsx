import { useState } from 'react'
import { bodyBack } from '@/data/bodymap/bodyBack'
import { bodyFemaleBack } from '@/data/bodymap/bodyFemaleBack'
import { bodyFemaleFront } from '@/data/bodymap/bodyFemaleFront'
import { bodyFront } from '@/data/bodymap/bodyFront'
import type { BodyPart } from '@/data/bodymap/types'
import { haptic } from '@/lib/haptics'
import type { Region } from './stats'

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

/** Which of our muscle regions colours which outline (slug from the anatomy data). */
const SLUG_REGIONS: Record<string, Region[]> = {
  chest: ['chest'],
  deltoids: ['shoulders'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearm: ['forearms'],
  abs: ['abs'],
  obliques: ['abs'],
  quadriceps: ['quads'],
  adductors: ['adductors'],
  trapezius: ['traps'],
  'upper-back': ['lats', 'middleback'],
  'lower-back': ['lowerback'],
  gluteal: ['glutes'],
  hamstring: ['hamstrings'],
  calves: ['calves'],
}

const SLUG_DE: Record<string, string> = {
  obliques: 'Seitliche Bauchmuskeln',
  'upper-back': 'Rücken (Latissimus, oben)',
}

function loadOf(slug: string, load: Partial<Record<Region, number>>): number {
  const regions = SLUG_REGIONS[slug]
  if (!regions) return -1 // not a trainable muscle (head, hands, knees …)
  return Math.max(...regions.map((r) => load[r] ?? 0))
}

function Figure({ parts, viewBox, load, max, selected, onSelect, label }: { parts: BodyPart[]; viewBox: string; load: Partial<Record<Region, number>>; max: number; selected: string | null; onSelect: (slug: string) => void; label: string }) {
  return (
    <figure className="flex flex-1 flex-col items-center">
      <svg viewBox={viewBox} className="h-72 w-auto" role="img" aria-label={label}>
        {parts.map((p) => {
          const v = loadOf(p.slug, load)
          const trainable = v >= 0
          const intensity = trainable ? Math.min(1, v / max) : 0
          const isSel = selected === p.slug
          const fill = p.slug === 'hair' ? 'var(--body-hair)' : !trainable ? 'var(--body-base)' : intensity > 0 ? `color-mix(in srgb, var(--color-ember) ${Math.round(30 + intensity * 70)}%, var(--body-muscle))` : 'var(--body-muscle)'
          const paths = [...(p.path.common ?? []), ...(p.path.left ?? []), ...(p.path.right ?? [])]
          return (
            <g
              key={p.slug}
              onClick={trainable ? () => { haptic(); onSelect(p.slug) } : undefined}
              style={{ cursor: trainable ? 'pointer' : undefined }}
            >
              {paths.map((d, i) => (
                <path key={i} d={d} fill={fill} stroke={isSel ? 'var(--ink)' : 'var(--body-stroke)'} strokeWidth={isSel ? 4 : 1.5} style={{ transition: 'fill 300ms' }} />
              ))}
            </g>
          )
        })}
      </svg>
      <figcaption className="mt-1 text-[13px] text-[color:var(--ink-2)]">{label}</figcaption>
    </figure>
  )
}

export function BodyMap({ load, max, female, describe, legend = ['wenig', 'viel'] }: { load: Partial<Record<Region, number>>; max: number; female?: boolean; describe?: (v: number) => string; legend?: [string, string] }) {
  const [selected, setSelected] = useState<string | null>(null)
  const sets = selected ? loadOf(selected, load) : 0
  const name = selected ? (SLUG_DE[selected] ?? REGION_DE[SLUG_REGIONS[selected][0]]) : null
  return (
    <div className="px-2 pb-3 pt-4">
      <div className="flex justify-center gap-2">
        <Figure parts={female ? bodyFemaleFront : bodyFront} viewBox="0 0 724 1448" load={load} max={max} selected={selected} onSelect={setSelected} label="Vorne" />
        <Figure parts={female ? bodyFemaleBack : bodyBack} viewBox="724 0 724 1448" load={load} max={max} selected={selected} onSelect={setSelected} label="Hinten" />
      </div>
      <div className="mt-2 flex min-h-[44px] items-center justify-between gap-3 rounded-[12px] bg-[var(--fill)] px-3 py-2">
        {selected ? (
          <>
            <span className="text-[15px] font-semibold">{name}</span>
            <span className="num text-[15px] text-[color:var(--ink-2)]">{describe ? describe(sets) : `${sets % 1 ? sets.toFixed(1) : sets} ${sets === 1 ? 'Satz' : 'Sätze'}`}</span>
          </>
        ) : (
          <>
            <span className="text-[14px] text-[color:var(--ink-2)]">Tippe auf einen Muskel</span>
            <span className="flex items-center gap-1.5 text-[12px] text-[color:var(--ink-3)]">
              {legend[0]}
              <span className="h-2 w-16 rounded-full" style={{ background: 'linear-gradient(90deg, var(--body-muscle), var(--color-ember))' }} />
              {legend[1]}
            </span>
          </>
        )}
      </div>
    </div>
  )
}
