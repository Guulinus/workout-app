import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { DEFAULT_SETTINGS, db } from '@/db/db'
import { loadCatalog } from '@/lib/exercises'
import type { Exercise, Settings } from '@/lib/types'
import { setHapticsEnabled } from '@/lib/haptics'

export function useProfile() {
  return useLiveQuery(() => db.profile.get('me'), [], null)
}

export function useSettings(): Settings {
  const s = useLiveQuery(() => db.settings.get('app'), [])
  return { ...DEFAULT_SETTINGS, ...(s ?? {}) }
}

export function useActivePlan() {
  return useLiveQuery(() => db.plans.where('active').equals(1).first(), [], null)
}

// ---------- exercise catalog ----------
interface CatalogState {
  catalog: Map<string, Exercise> | null
  error: string | null
  load: () => Promise<void>
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  catalog: null,
  error: null,
  load: async () => {
    if (get().catalog) return
    try {
      const custom = await db.customExercises.toArray()
      set({ catalog: await loadCatalog(custom) })
    } catch {
      set({ error: 'Übungen konnten nicht geladen werden. Prüf deine Internetverbindung und öffne die App erneut.' })
    }
  },
}))

export function useCatalog() {
  const { catalog, load } = useCatalogStore()
  useEffect(() => {
    void load()
  }, [load])
  return catalog
}

// ---------- theme ----------
/**
 * The theme is also kept in localStorage, so index.html can apply it before the
 * first paint. iOS takes the status bar colour from the first frame; flipping
 * light → dark after the database loaded left it white.
 */
export function useApplyTheme(settings: Settings) {
  const loaded = useLiveQuery(() => db.settings.get('app').then((s) => !!s || 'none'), [])
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  const stored = localStorage.getItem('forge-theme') as Settings['theme'] | null
  // until the database answered, keep what the page started with
  const theme = loaded ? settings.theme : (stored ?? settings.theme)
  useEffect(() => {
    if (loaded) localStorage.setItem('forge-theme', settings.theme)
  }, [loaded, settings.theme])
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const dark = theme === 'dark' || (theme === 'auto' && systemDark)
  useEffect(() => setHapticsEnabled(settings.haptics !== false), [settings.haptics])
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--adj-top', `${settings.adjTop ?? 0}px`)
    root.style.setProperty('--adj-bottom', `${settings.adjBottom ?? 0}px`)
  }, [settings.adjTop, settings.adjBottom])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.style.setProperty('--accent', settings.accent)
    // the app theme can differ from the system theme: set every theme-color tag
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#000000' : '#f2f3f5'))
  }, [dark, settings.accent])
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}

/**
 * With a solid status bar the web view starts below the clock and reaches the
 * bottom of the screen, so the reported safe areas are correct as they are.
 * Only safeguard: if the window still ends clearly above the screen bottom
 * (no room for the home indicator), do not add the bottom inset on top of it.
 */
export function applySafeAreaFallback() {
  const ios = /iPhone|iPod/.test(navigator.userAgent)
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches
  if (!ios || !standalone) return
  const check = () => {
    if (window.innerHeight < window.innerWidth) return // landscape: leave as is
    // Normal: window = screen minus the status bar (≤ 62 pt).
    // If clearly more is missing, the home-indicator zone is already excluded.
    const missing = screen.height - window.innerHeight
    document.documentElement.style.setProperty('--safe-bottom', missing > 70 ? '0px' : 'var(--safe-bottom-raw)')
  }
  check()
  window.addEventListener('resize', check)
}
