import { CURATED, CUSTOM_BASE } from '@/data/curated'
import type { Equipment, Exercise, Limitation, Pattern, RawExercise } from './types'

export const MUSCLE_DE: Record<string, string> = {
  abdominals: 'Bauch',
  abductors: 'Abduktoren',
  adductors: 'Adduktoren',
  biceps: 'Bizeps',
  calves: 'Waden',
  chest: 'Brust',
  forearms: 'Unterarme',
  glutes: 'Po',
  hamstrings: 'Beinbeuger',
  lats: 'Latissimus',
  'lower back': 'Unterer Rücken',
  'middle back': 'Oberer Rücken',
  neck: 'Nacken',
  quadriceps: 'Oberschenkel',
  shoulders: 'Schultern',
  traps: 'Trapez',
  triceps: 'Trizeps',
}

export const EQUIPMENT_DE: Record<Equipment, string> = {
  bodyweight: 'Körpergewicht',
  pullupbar: 'Klimmzugstange',
  dumbbell: 'Kurzhanteln',
  barbell: 'Langhantel + Scheiben',
  bench: 'Hantelbank',
  kettlebell: 'Kettlebell',
  bands: 'Widerstandsbänder',
  cable: 'Kabelzug',
  machine: 'Geräte (Gym)',
  ezbar: 'SZ-Stange',
  medball: 'Medizinball',
  ball: 'Gymnastikball',
  rope: 'Springseil',
}

export const PATTERN_DE: Record<Pattern, string> = {
  push_h: 'Drücken horizontal',
  push_v: 'Drücken über Kopf',
  pull_h: 'Rudern',
  pull_v: 'Ziehen vertikal',
  squat: 'Kniebeuge',
  hinge: 'Hüftbeuge',
  lunge: 'Ausfallschritt',
  core: 'Rumpf',
  biceps: 'Bizeps',
  triceps: 'Trizeps',
  shoulders: 'Schultern',
  chest_iso: 'Brust-Isolation',
  legs_iso: 'Bein-Isolation',
  calves: 'Waden',
  conditioning: 'Kondition',
  mobility: 'Mobilität',
  skill: 'Skill-Training',
}

const RAW_EQUIPMENT: Record<string, Equipment[]> = {
  'body only': [],
  dumbbell: ['dumbbell'],
  barbell: ['barbell'],
  kettlebells: ['kettlebell'],
  bands: ['bands'],
  cable: ['cable'],
  machine: ['machine'],
  'e-z curl bar': ['ezbar'],
  'medicine ball': ['medball'],
  'exercise ball': ['ball'],
}

export function enrich(raw: RawExercise): Exercise {
  const c = CURATED[raw.id]
  const requires: Equipment[] = c?.requires ?? RAW_EQUIPMENT[raw.equipment ?? ''] ?? ['machine']
  const load = c?.load ?? (raw.category === 'stretching' ? 'time' : requires.length === 0 ? 'bodyweight' : 'weight')
  return {
    ...raw,
    title: c?.de ?? raw.name,
    pattern: c?.pattern,
    requires,
    load,
    avoid: c?.avoid ?? [],
    easier: c?.easier,
    harder: c?.harder,
    stepsDe: c?.steps,
    mistakesDe: c?.mistakes,
    core: c?.core,
    camera: c?.camera,
    curated: !!c,
  }
}

/** Check if the user's equipment covers the exercise. Gym (machine) access implies everything. */
export function hasEquipment(ex: Exercise, owned: Equipment[]): boolean {
  if (owned.includes('machine')) return true
  return ex.requires.every((r) => owned.includes(r))
}

export function isAllowed(ex: Exercise, limitations: Limitation[]): boolean {
  return !ex.avoid.some((a) => limitations.includes(a))
}

// ---------- Runtime catalog (loaded from /data/exercises.json) ----------
let catalog: Map<string, Exercise> | null = null
let loading: Promise<Map<string, Exercise>> | null = null

export function buildCatalog(raw: RawExercise[], extra: Exercise[] = []): Map<string, Exercise> {
  const map = new Map<string, Exercise>()
  for (const r of [...raw, ...CUSTOM_BASE]) map.set(r.id, enrich(r))
  for (const e of extra) map.set(e.id, e)
  return map
}

export function loadCatalog(extra: Exercise[] = []): Promise<Map<string, Exercise>> {
  if (catalog && extra.length === 0) return Promise.resolve(catalog)
  loading ??= fetch(`${import.meta.env.BASE_URL}data/exercises.json`)
    .then((r) => r.json() as Promise<RawExercise[]>)
    .then((raw) => {
      catalog = buildCatalog(raw)
      return catalog
    })
  return loading.then((c) => {
    for (const e of extra) c.set(e.id, e)
    return c
  })
}

export function getCatalog(): Map<string, Exercise> | null {
  return catalog
}

export function imageUrl(ex: Pick<Exercise, 'id'>, n: number): string {
  return `${import.meta.env.BASE_URL}exercises/${ex.id}/${n}.webp`
}

export function youtubeUrl(ex: Exercise): string {
  const q = encodeURIComponent(`${ex.name} exercise proper form`)
  return `https://www.youtube.com/results?search_query=${q}`
}
