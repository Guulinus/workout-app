import type { CardStyle, Corners, Palette, TabStyle } from '@/lib/types'

/** Colour worlds. The colours here only draw the previews; the real ones live in index.css. */
export const PALETTES: { id: Palette; name: string; accent: string; light: [string, string, string]; dark: [string, string, string] }[] = [
  { id: 'classic', name: 'Klassisch', accent: '#FF6A3D', light: ['#f2f3f5', '#ffffff', 'transparent'], dark: ['#000000', '#131315', 'transparent'] },
  { id: 'ocean', name: 'Ozean', accent: '#2FA4E7', light: ['#e7f0f7', '#ffffff', 'rgba(56,160,220,0.45)'], dark: ['#03111b', '#0a2030', 'rgba(30,140,220,0.55)'] },
  { id: 'sunset', name: 'Abendrot', accent: '#FF7A45', light: ['#fbede4', '#fffaf7', 'rgba(255,140,80,0.5)'], dark: ['#150908', '#25120e', 'rgba(255,100,60,0.55)'] },
  { id: 'forest', name: 'Wald', accent: '#3FBF7F', light: ['#eaf2eb', '#ffffff', 'rgba(80,180,120,0.42)'], dark: ['#05110b', '#0d2017', 'rgba(50,170,100,0.5)'] },
  { id: 'lavender', name: 'Lavendel', accent: '#8B6CF0', light: ['#efebfa', '#ffffff', 'rgba(150,110,240,0.45)'], dark: ['#0c0918', '#191430', 'rgba(130,90,255,0.55)'] },
  { id: 'candy', name: 'Bonbon', accent: '#FF4F9A', light: ['#fcebf2', '#ffffff', 'rgba(255,100,160,0.42)'], dark: ['#17060e', '#290e1b', 'rgba(255,70,140,0.5)'] },
  { id: 'sand', name: 'Sand', accent: '#E0A030', light: ['#f3eee5', '#fffdf9', 'rgba(235,180,95,0.42)'], dark: ['#110f0b', '#1e1a14', 'rgba(220,160,70,0.42)'] },
  { id: 'aurora', name: 'Polarlicht', accent: '#2EC4B6', light: ['#ecf1fa', '#ffffff', 'rgba(60,200,170,0.42)'], dark: ['#040915', '#0c1526', 'rgba(40,210,170,0.45)'] },
]

export const CARD_STYLES: { value: CardStyle; label: string }[] = [
  { value: 'flat', label: 'Flächig' },
  { value: 'glass', label: 'Glas' },
  { value: 'outline', label: 'Kontur' },
]
export const CORNERS: { value: Corners; label: string }[] = [
  { value: 'sharp', label: 'Kantig' },
  { value: 'normal', label: 'Rund' },
  { value: 'soft', label: 'Weich' },
]
export const TAB_STYLES: { value: TabStyle; label: string }[] = [
  { value: 'floating', label: 'Schwebend' },
  { value: 'classic', label: 'Klassisch' },
]
