import type { Profile } from '@/lib/types'

export type Build = 'lean' | 'athletic' | 'strong'
export type Face = 'oval' | 'round' | 'square' | 'heart' | 'long' | 'wide'
export type Eyes = 'round' | 'almond' | 'lashes' | 'sleepy' | 'focused' | 'happy' | 'wink'
export type Brows = 'natural' | 'thick' | 'thin' | 'arched' | 'straight' | 'angry'
export type Nose = 'straight' | 'button' | 'wide' | 'pointed' | 'round'
export type Mouth = 'smile' | 'grin' | 'laugh' | 'smirk' | 'neutral' | 'tongue' | 'lips'
export type Detail = 'none' | 'blush' | 'freckles' | 'eyeblack' | 'facepaint' | 'scar' | 'mole'
export type Hair =
  | 'none' | 'buzz' | 'fade' | 'short' | 'quiff' | 'sidepart' | 'spiky' | 'undercut' | 'curly' | 'afro' | 'mohawk'
  | 'cornrows' | 'dreads' | 'pixie' | 'bob' | 'wavy' | 'long' | 'braids' | 'ponytail' | 'bun' | 'manbun' | 'spacebuns'
export type Beard = 'none' | 'stubble' | 'mustache' | 'goatee' | 'chinstrap' | 'full'
export type Outfit = 'tee' | 'vneck' | 'muscle' | 'tank' | 'stringer' | 'compression' | 'hoodie' | 'jacket' | 'polo' | 'jersey'
export type Print = 'none' | 'logo' | 'stripes' | 'twotone' | 'number'
export type HeadGear = 'none' | 'headband' | 'cap' | 'capback' | 'beanie' | 'bandana' | 'headphones'
export type Eyewear = 'none' | 'round' | 'square' | 'sport' | 'aviator'
export type Neck = 'none' | 'chain' | 'silver' | 'whistle' | 'towel' | 'medal'
export type Ears = 'none' | 'studs' | 'hoops'
export type BgStyle = 'plain' | 'rays' | 'rings' | 'dots' | 'stripes' | 'plates'

export interface AvatarConfig {
  skin: number
  build: Build
  face: Face
  eyes: Eyes
  eyeColor: number
  brows: Brows
  nose: Nose
  mouth: Mouth
  lipColor: number
  detail: Detail
  hair: Hair
  hairColor: number
  beard: Beard
  outfit: Outfit
  outfitColor: number
  print: Print
  printColor: number
  head: HeadGear
  headColor: number
  eyewear: Eyewear
  neck: Neck
  ears: Ears
  bg: number
  bgStyle: BgStyle
}

/** [base, shade, light] */
export const SKINS: [string, string, string][] = [
  ['#FFE3D3', '#F0BCA3', '#FFF2EA'],
  ['#FBD3C4', '#EAAE9A', '#FFE6DC'],
  ['#F6C9A4', '#E2A57D', '#FCDDC2'],
  ['#E8B289', '#CC9064', '#F4C8A4'],
  ['#D9B07E', '#BE915F', '#E8C597'],
  ['#C98D60', '#AA6F45', '#DCA57C'],
  ['#A26941', '#83512E', '#B9825A'],
  ['#7B4A2A', '#5E351C', '#93603D'],
  ['#58341F', '#412515', '#6E4630'],
  ['#3F2418', '#2C180F', '#55331F'],
]
export const HAIR_COLORS = ['#1F1A17', '#3D2A1E', '#6B4428', '#A8743F', '#E2B867', '#F3DFA2', '#B5502C', '#8A3A2A', '#B9B9BF', '#F1EEE7', '#EC5C9C', '#8B6CF0', '#4D7CFE', '#3FBF7F']
export const EYE_COLORS = ['#5A3A22', '#2B1C14', '#8A6A2E', '#4F8A4B', '#3E7CC4', '#7D8A96', '#8B6CF0']
/** 0 = natural (from the skin) */
export const LIP_COLORS = ['', '#E36B87', '#C8283C', '#8E2D57', '#C98B78', '#3A2A3A']
export const COLORS = ['#1F2026', '#F4F4F6', '#FF6A3D', '#FF3D6E', '#8B6CF0', '#2FA4E7', '#2EC4B6', '#3FBF7F', '#F5B83D', '#6B7280', '#1E3A8A', '#7A2E3A']
/** [top, bottom] of the background gradient */
export const BACKGROUNDS: [string, string][] = [
  ['#FFB36B', '#FF5E62'],
  ['#7FD8FF', '#2B7FF0'],
  ['#C3A6FF', '#7B5CF0'],
  ['#7BF0B0', '#1FB58F'],
  ['#FFE27A', '#F79A1C'],
  ['#FFC2DA', '#F2668B'],
  ['#9AA7C7', '#3B4766'],
  ['#3A3A46', '#121218'],
  ['#F4F1EA', '#D8D2C4'],
  ['#2C5364', '#0F2027'],
]

type Opt<T> = { value: T; label: string }
export const BUILDS: Opt<Build>[] = [
  { value: 'lean', label: 'Schlank' },
  { value: 'athletic', label: 'Athletisch' },
  { value: 'strong', label: 'Kräftig' },
]
export const FACES: Opt<Face>[] = [
  { value: 'oval', label: 'Oval' },
  { value: 'round', label: 'Rund' },
  { value: 'square', label: 'Kantig' },
  { value: 'heart', label: 'Herz' },
  { value: 'long', label: 'Schmal' },
  { value: 'wide', label: 'Breit' },
]
export const EYES: Opt<Eyes>[] = [
  { value: 'round', label: 'Rund' },
  { value: 'almond', label: 'Mandel' },
  { value: 'lashes', label: 'Wimpern' },
  { value: 'sleepy', label: 'Entspannt' },
  { value: 'focused', label: 'Fokus' },
  { value: 'happy', label: 'Fröhlich' },
  { value: 'wink', label: 'Zwinkern' },
]
export const BROWS: Opt<Brows>[] = [
  { value: 'natural', label: 'Natürlich' },
  { value: 'thick', label: 'Buschig' },
  { value: 'thin', label: 'Fein' },
  { value: 'arched', label: 'Gebogen' },
  { value: 'straight', label: 'Gerade' },
  { value: 'angry', label: 'Entschlossen' },
]
export const NOSES: Opt<Nose>[] = [
  { value: 'straight', label: 'Gerade' },
  { value: 'button', label: 'Stups' },
  { value: 'wide', label: 'Breit' },
  { value: 'pointed', label: 'Spitz' },
  { value: 'round', label: 'Rund' },
]
export const MOUTHS: Opt<Mouth>[] = [
  { value: 'smile', label: 'Lächeln' },
  { value: 'grin', label: 'Strahlen' },
  { value: 'laugh', label: 'Lachen' },
  { value: 'smirk', label: 'Grinsen' },
  { value: 'neutral', label: 'Ernst' },
  { value: 'tongue', label: 'Frech' },
  { value: 'lips', label: 'Volle Lippen' },
]
export const DETAILS: Opt<Detail>[] = [
  { value: 'none', label: 'Nichts' },
  { value: 'blush', label: 'Rouge' },
  { value: 'freckles', label: 'Sommersprossen' },
  { value: 'eyeblack', label: 'Eye Black' },
  { value: 'facepaint', label: 'Kriegsbemalung' },
  { value: 'scar', label: 'Narbe' },
  { value: 'mole', label: 'Muttermal' },
]
export const HAIRS: Opt<Hair>[] = [
  { value: 'short', label: 'Kurz' },
  { value: 'buzz', label: 'Buzz' },
  { value: 'fade', label: 'Fade' },
  { value: 'quiff', label: 'Tolle' },
  { value: 'sidepart', label: 'Scheitel' },
  { value: 'spiky', label: 'Stachelig' },
  { value: 'undercut', label: 'Undercut' },
  { value: 'curly', label: 'Locken' },
  { value: 'afro', label: 'Afro' },
  { value: 'mohawk', label: 'Iro' },
  { value: 'cornrows', label: 'Cornrows' },
  { value: 'dreads', label: 'Dreads' },
  { value: 'pixie', label: 'Pixie' },
  { value: 'bob', label: 'Bob' },
  { value: 'wavy', label: 'Wellig' },
  { value: 'long', label: 'Lang' },
  { value: 'braids', label: 'Zöpfchen' },
  { value: 'ponytail', label: 'Zopf' },
  { value: 'bun', label: 'Dutt' },
  { value: 'manbun', label: 'Man Bun' },
  { value: 'spacebuns', label: 'Space Buns' },
  { value: 'none', label: 'Glatze' },
]
export const BEARDS: Opt<Beard>[] = [
  { value: 'none', label: 'Keiner' },
  { value: 'stubble', label: 'Stoppeln' },
  { value: 'mustache', label: 'Schnauz' },
  { value: 'goatee', label: 'Kinnbart' },
  { value: 'chinstrap', label: 'Kinnriemen' },
  { value: 'full', label: 'Vollbart' },
]
export const OUTFITS: Opt<Outfit>[] = [
  { value: 'tee', label: 'T-Shirt' },
  { value: 'vneck', label: 'V-Ausschnitt' },
  { value: 'muscle', label: 'Muscle Shirt' },
  { value: 'tank', label: 'Tanktop' },
  { value: 'stringer', label: 'Stringer' },
  { value: 'compression', label: 'Funktion' },
  { value: 'hoodie', label: 'Hoodie' },
  { value: 'jacket', label: 'Trainingsjacke' },
  { value: 'polo', label: 'Polo' },
  { value: 'jersey', label: 'Trikot' },
]
export const PRINTS: Opt<Print>[] = [
  { value: 'none', label: 'Uni' },
  { value: 'logo', label: 'Logo' },
  { value: 'stripes', label: 'Streifen' },
  { value: 'twotone', label: 'Zweifarbig' },
  { value: 'number', label: 'Nummer' },
]
export const HEADGEAR: Opt<HeadGear>[] = [
  { value: 'none', label: 'Nichts' },
  { value: 'headband', label: 'Stirnband' },
  { value: 'cap', label: 'Cap' },
  { value: 'capback', label: 'Cap verkehrt' },
  { value: 'beanie', label: 'Mütze' },
  { value: 'bandana', label: 'Bandana' },
  { value: 'headphones', label: 'Kopfhörer' },
]
export const EYEWEAR: Opt<Eyewear>[] = [
  { value: 'none', label: 'Nichts' },
  { value: 'round', label: 'Runde Brille' },
  { value: 'square', label: 'Eckige Brille' },
  { value: 'sport', label: 'Sportbrille' },
  { value: 'aviator', label: 'Pilotenbrille' },
]
export const NECKS: Opt<Neck>[] = [
  { value: 'none', label: 'Nichts' },
  { value: 'chain', label: 'Goldkette' },
  { value: 'silver', label: 'Silberkette' },
  { value: 'whistle', label: 'Pfeife' },
  { value: 'towel', label: 'Handtuch' },
  { value: 'medal', label: 'Medaille' },
]
export const EARS: Opt<Ears>[] = [
  { value: 'none', label: 'Nichts' },
  { value: 'studs', label: 'Stecker' },
  { value: 'hoops', label: 'Creolen' },
]
export const BG_STYLES: Opt<BgStyle>[] = [
  { value: 'plain', label: 'Verlauf' },
  { value: 'rays', label: 'Strahlen' },
  { value: 'rings', label: 'Ringe' },
  { value: 'dots', label: 'Punkte' },
  { value: 'stripes', label: 'Streifen' },
  { value: 'plates', label: 'Hantelscheiben' },
]

/** Rewards: some items open up with your level, so training unlocks new looks. */
export const UNLOCKS: Partial<Record<keyof AvatarConfig, Record<string, number>>> = {
  neck: { chain: 3, silver: 2, medal: 8 },
  eyewear: { aviator: 5, sport: 2 },
  print: { number: 4 },
  outfit: { jersey: 3, jacket: 6 },
  head: { capback: 2, beanie: 4 },
  detail: { facepaint: 6, eyeblack: 3 },
  bgStyle: { rays: 2, plates: 7, rings: 5 },
}
export const unlockLevel = (k: keyof AvatarConfig, v: unknown) => UNLOCKS[k]?.[String(v)] ?? 0

export const DEFAULT_AVATAR: AvatarConfig = {
  skin: 2, build: 'athletic', face: 'oval', eyes: 'round', eyeColor: 0, brows: 'natural', nose: 'straight', mouth: 'smile', lipColor: 0, detail: 'none',
  hair: 'short', hairColor: 1, beard: 'none', outfit: 'tee', outfitColor: 2, print: 'none', printColor: 1, head: 'none', headColor: 0, eyewear: 'none', neck: 'none', ears: 'none', bg: 1, bgStyle: 'plain',
}

/** Avatars saved by the first version had one "extra" slot and other eye names. */
export function normalize(raw: Partial<AvatarConfig> & { extra?: string; extraColor?: number; eyes?: string }): AvatarConfig {
  const x = raw.extra
  const eyes = (raw.eyes as string | undefined) === 'normal' ? 'round' : raw.eyes
  const fix = <T,>(v: unknown, list: Opt<T>[], d: T): T => (list.some((o) => o.value === v) ? (v as T) : d)
  const a = { ...DEFAULT_AVATAR, ...raw } as AvatarConfig
  return {
    ...a,
    face: fix(a.face, FACES, 'oval'),
    eyes: fix(eyes, EYES, 'round'),
    hair: fix(a.hair, HAIRS, 'short'),
    outfit: fix(a.outfit, OUTFITS, 'tee'),
    head: raw.head ?? (x === 'headband' || x === 'cap' ? x : x === 'earbuds' ? 'headphones' : 'none'),
    headColor: raw.headColor ?? raw.extraColor ?? 0,
    eyewear: raw.eyewear ?? (x === 'glasses' ? 'round' : x === 'shades' ? 'sport' : 'none'),
  }
}

const pick = <T,>(list: readonly T[], r: () => number) => list[Math.floor(r() * list.length)]

/** Small seeded random, so the default avatar stays the same for the same name. */
function seeded(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

/** A random look from the items open at this level. */
export function randomAvatar(female: boolean, r: () => number = Math.random, level = 1): AvatarConfig {
  const open = <K extends keyof AvatarConfig>(k: K, list: AvatarConfig[K][]) => list.filter((v) => unlockLevel(k, v) <= level)
  const hair = female
    ? pick<Hair>(['long', 'ponytail', 'bun', 'bob', 'curly', 'afro', 'wavy', 'braids', 'pixie', 'spacebuns'], r)
    : pick<Hair>(['short', 'buzz', 'fade', 'quiff', 'sidepart', 'curly', 'afro', 'spiky', 'undercut', 'cornrows', 'dreads', 'manbun'], r)
  return {
    skin: Math.floor(r() * SKINS.length),
    build: pick<Build>(['lean', 'athletic', 'strong'], r),
    face: pick<Face>(['oval', 'round', 'square', 'heart', 'long', 'wide'], r),
    eyes: pick<Eyes>(female ? ['almond', 'lashes', 'round', 'happy'] : ['round', 'almond', 'focused', 'happy'], r),
    eyeColor: Math.floor(r() * 6),
    brows: pick<Brows>(['natural', 'natural', 'thick', 'arched', 'straight'], r),
    nose: pick<Nose>(['straight', 'button', 'wide', 'pointed', 'round'], r),
    mouth: pick<Mouth>(female ? ['smile', 'grin', 'lips', 'laugh'] : ['smile', 'grin', 'smirk', 'laugh'], r),
    lipColor: female && r() < 0.4 ? 1 + Math.floor(r() * 4) : 0,
    detail: pick(open('detail', ['none', 'none', 'none', 'blush', 'freckles']), r),
    hair,
    hairColor: Math.floor(r() * 8),
    beard: female ? 'none' : pick<Beard>(['none', 'none', 'stubble', 'goatee', 'full', 'mustache', 'chinstrap'], r),
    outfit: pick(open('outfit', ['tee', 'vneck', 'muscle', 'tank', 'stringer', 'compression', 'hoodie', 'jacket', 'polo', 'jersey']), r),
    outfitColor: Math.floor(r() * COLORS.length),
    print: pick(open('print', ['none', 'none', 'logo', 'stripes', 'twotone']), r),
    printColor: Math.floor(r() * COLORS.length),
    head: pick(open('head', ['none', 'none', 'none', 'headband', 'cap', 'capback', 'beanie', 'headphones']), r),
    headColor: Math.floor(r() * COLORS.length),
    eyewear: pick(open('eyewear', ['none', 'none', 'none', 'round', 'square']), r),
    neck: pick(open('neck', ['none', 'none', 'none', 'chain', 'whistle']), r),
    ears: female ? pick<Ears>(['none', 'studs', 'hoops'], r) : 'none',
    bg: Math.floor(r() * BACKGROUNDS.length),
    bgStyle: pick(open('bgStyle', ['plain', 'plain', 'dots', 'stripes']), r),
  }
}

/** The saved avatar, or one made up from the name until you design your own. */
export function avatarOf(p: (Pick<Profile, 'name' | 'sex'> & { avatar?: Partial<AvatarConfig> }) | undefined): AvatarConfig {
  if (p?.avatar) return normalize(p.avatar)
  return randomAvatar(p?.sex === 'female', seeded(p?.name || 'Forge'))
}
