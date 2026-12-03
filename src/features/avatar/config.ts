import type { Profile } from '@/lib/types'

export type Build = 'lean' | 'athletic' | 'strong'
export type Face = 'oval' | 'round' | 'square'
export type Hair = 'none' | 'buzz' | 'short' | 'quiff' | 'sidepart' | 'curly' | 'afro' | 'mohawk' | 'long' | 'bob' | 'bun' | 'ponytail'
export type Beard = 'none' | 'stubble' | 'mustache' | 'goatee' | 'full'
export type Eyes = 'normal' | 'happy' | 'focused' | 'wink'
export type Mouth = 'smile' | 'grin' | 'neutral' | 'smirk'
export type Outfit = 'tee' | 'tank' | 'stringer' | 'hoodie' | 'compression' | 'jersey'
export type Extra = 'none' | 'headband' | 'cap' | 'glasses' | 'shades' | 'earbuds'

export interface AvatarConfig {
  skin: number
  build: Build
  face: Face
  hair: Hair
  hairColor: number
  beard: Beard
  eyes: Eyes
  mouth: Mouth
  outfit: Outfit
  outfitColor: number
  extra: Extra
  extraColor: number
  bg: number
}

/** [base, shade, light] */
export const SKINS: [string, string, string][] = [
  ['#FFE0CB', '#F2B99A', '#FFF0E6'],
  ['#F6C9A4', '#E2A57D', '#FCDDC2'],
  ['#E8B289', '#CC9064', '#F4C8A4'],
  ['#C98D60', '#AA6F45', '#DCA57C'],
  ['#A26941', '#83512E', '#B9825A'],
  ['#7B4A2A', '#5E351C', '#93603D'],
  ['#58341F', '#412515', '#6E4630'],
]

export const HAIR_COLORS = ['#1F1A17', '#3D2A1E', '#6B4428', '#A8743F', '#E2B867', '#B5502C', '#B9B9BF', '#F1EEE7', '#EC5C9C', '#4D7CFE', '#3FBF7F']

export const OUTFIT_COLORS = ['#1F2026', '#F4F4F6', '#FF6A3D', '#FF3D6E', '#8B6CF0', '#2FA4E7', '#2EC4B6', '#3FBF7F', '#F5B83D', '#6B7280', '#1E3A8A']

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
]

export const BUILDS: { value: Build; label: string }[] = [
  { value: 'lean', label: 'Schlank' },
  { value: 'athletic', label: 'Athletisch' },
  { value: 'strong', label: 'Kräftig' },
]
export const FACES: { value: Face; label: string }[] = [
  { value: 'oval', label: 'Oval' },
  { value: 'round', label: 'Rund' },
  { value: 'square', label: 'Kantig' },
]
export const HAIRS: { value: Hair; label: string }[] = [
  { value: 'short', label: 'Kurz' },
  { value: 'buzz', label: 'Buzz' },
  { value: 'quiff', label: 'Tolle' },
  { value: 'sidepart', label: 'Seitenscheitel' },
  { value: 'curly', label: 'Locken' },
  { value: 'afro', label: 'Afro' },
  { value: 'mohawk', label: 'Iro' },
  { value: 'bob', label: 'Bob' },
  { value: 'long', label: 'Lang' },
  { value: 'ponytail', label: 'Zopf' },
  { value: 'bun', label: 'Dutt' },
  { value: 'none', label: 'Glatze' },
]
export const BEARDS: { value: Beard; label: string }[] = [
  { value: 'none', label: 'Keiner' },
  { value: 'stubble', label: 'Stoppeln' },
  { value: 'mustache', label: 'Schnauz' },
  { value: 'goatee', label: 'Kinnbart' },
  { value: 'full', label: 'Vollbart' },
]
export const EYES: { value: Eyes; label: string }[] = [
  { value: 'normal', label: 'Wach' },
  { value: 'happy', label: 'Fröhlich' },
  { value: 'focused', label: 'Fokus' },
  { value: 'wink', label: 'Zwinkern' },
]
export const MOUTHS: { value: Mouth; label: string }[] = [
  { value: 'smile', label: 'Lächeln' },
  { value: 'grin', label: 'Strahlen' },
  { value: 'smirk', label: 'Grinsen' },
  { value: 'neutral', label: 'Ernst' },
]
export const OUTFITS: { value: Outfit; label: string }[] = [
  { value: 'tee', label: 'T-Shirt' },
  { value: 'tank', label: 'Tanktop' },
  { value: 'stringer', label: 'Stringer' },
  { value: 'hoodie', label: 'Hoodie' },
  { value: 'compression', label: 'Funktion' },
  { value: 'jersey', label: 'Trikot' },
]
export const EXTRAS: { value: Extra; label: string }[] = [
  { value: 'none', label: 'Nichts' },
  { value: 'headband', label: 'Stirnband' },
  { value: 'cap', label: 'Cap' },
  { value: 'glasses', label: 'Brille' },
  { value: 'shades', label: 'Sonnenbrille' },
  { value: 'earbuds', label: 'Kopfhörer' },
]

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

export function randomAvatar(female: boolean, r: () => number = Math.random): AvatarConfig {
  const hair = female ? pick<Hair>(['long', 'ponytail', 'bun', 'bob', 'curly', 'afro'], r) : pick<Hair>(['short', 'buzz', 'quiff', 'sidepart', 'curly', 'afro', 'mohawk'], r)
  return {
    skin: Math.floor(r() * SKINS.length),
    build: pick<Build>(['lean', 'athletic', 'strong'], r),
    face: pick<Face>(['oval', 'round', 'square'], r),
    hair,
    hairColor: Math.floor(r() * 7),
    beard: female ? 'none' : pick<Beard>(['none', 'none', 'stubble', 'goatee', 'full', 'mustache'], r),
    eyes: pick<Eyes>(['normal', 'normal', 'happy', 'focused'], r),
    mouth: pick<Mouth>(['smile', 'grin', 'smirk'], r),
    outfit: pick<Outfit>(['tee', 'tank', 'hoodie', 'compression', 'jersey', 'stringer'], r),
    outfitColor: Math.floor(r() * OUTFIT_COLORS.length),
    extra: pick<Extra>(['none', 'none', 'none', 'headband', 'cap', 'glasses', 'earbuds'], r),
    extraColor: Math.floor(r() * OUTFIT_COLORS.length),
    bg: Math.floor(r() * BACKGROUNDS.length),
  }
}

/** The saved avatar, or one made up from the name until you design your own. */
export function avatarOf(p: Pick<Profile, 'name' | 'sex'> & { avatar?: AvatarConfig } | undefined): AvatarConfig {
  if (p?.avatar) return p.avatar
  return randomAvatar(p?.sex === 'female', seeded(p?.name || 'Forge'))
}
