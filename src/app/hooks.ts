import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { create } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import { DEFAULT_SETTINGS, db } from '@/db/db'
import { loadCatalog } from '@/lib/exercises'
import type { Exercise, Session, Settings } from '@/lib/types'
import { setHapticsEnabled } from '@/lib/haptics'

export function useProfile() {
  return useLiveQuery(() => db.profile.get('me'), [], null)
}

// ---------- workout history ----------
// One shared query for every screen that needs all sessions (ranks, level, stats, badges …):
// before, each of them read and copied the whole history from the database on its own.
const useSessionsStore = create<{ list: Session[] | undefined }>(() => ({ list: undefined }))
let watchingSessions = false
function watchSessions() {
  if (watchingSessions) return
  watchingSessions = true
  liveQuery(() => db.sessions.toArray()).subscribe({
    next: (list) => useSessionsStore.setState({ list }),
    error: () => {
      watchingSessions = false
    },
  })
}

/** All workouts (undefined while loading). The same array for everyone until something changes. */
export function useSessions(): Session[] | undefined {
  watchSessions()
  return useSessionsStore((x) => x.list)
}

// ---------- settings ----------
// One shared subscription for the whole app instead of one database query per component.
// The object only changes when the settings change, so memoised parts can skip re-rendering.
interface SettingsState {
  s: Settings
  /** undefined until the database answered, then whether settings were ever saved */
  saved: boolean | undefined
}
const useSettingsStore = create<SettingsState>(() => ({ s: DEFAULT_SETTINGS, saved: undefined }))
let watching = false
const same = (a: unknown, b: unknown) => a === b || (typeof a === 'object' && a !== null && typeof b === 'object' && b !== null && JSON.stringify(a) === JSON.stringify(b))
function watchSettings() {
  if (watching) return
  watching = true
  liveQuery(() => db.settings.get('app')).subscribe({
    next: (v) => {
      const prev = useSettingsStore.getState().s
      const next = { ...DEFAULT_SETTINGS, ...(v ?? {}) } as Record<string, unknown>
      // keep the old reference of every field that did not change, so selectors stay equal
      const old = prev as unknown as Record<string, unknown>
      for (const k of Object.keys(next)) if (k in old && same(old[k], next[k])) next[k] = old[k]
      const keys = Object.keys(next)
      const unchanged = keys.length === Object.keys(old).length && keys.every((k) => next[k] === old[k])
      useSettingsStore.setState({ s: unchanged ? prev : (next as unknown as Settings), saved: !!v })
    },
    error: () => {
      watching = false
    },
  })
}

/** All settings. Re-renders on every settings change: prefer useSetting for a few fields. */
export function useSettings(): Settings {
  watchSettings()
  return useSettingsStore((x) => x.s)
}

/** Only the picked part of the settings; re-renders only when that part changes (shallow compare). */
export function useSetting<T>(pick: (s: Settings) => T): T {
  watchSettings()
  return useSettingsStore(useShallow((x) => pick(x.s)))
}

/** Whether the settings were loaded yet (undefined) and ever saved. */
export const useSettingsSaved = () => {
  watchSettings()
  return useSettingsStore((x) => x.saved)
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
export function useApplyTheme() {
  const settings = useSetting((s) => ({ theme: s.theme, haptics: s.haptics, adjTop: s.adjTop, adjBottom: s.adjBottom, accent: s.accent, palette: s.palette, cards: s.cards, corners: s.corners }))
  const loaded = useSettingsSaved() !== undefined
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
    const root = document.documentElement
    // until the database answered, keep the look index.html applied before the first paint
    const palette = loaded ? (settings.palette ?? 'classic') : (localStorage.getItem('forge-palette') ?? 'classic')
    root.classList.toggle('dark', dark)
    root.style.background = '' // index.html set a first-paint colour; the stylesheet takes over
    root.style.setProperty('--accent', settings.accent)
    const set = (k: string, v: string | undefined, plain: string) => (v && v !== plain ? root.setAttribute(k, v) : root.removeAttribute(k))
    set('data-palette', palette, 'classic')
    set('data-cards', settings.cards, 'flat')
    set('data-corners', settings.corners, 'normal')
    // the status bar takes the page colour: set every theme-color tag, remember it for the next start
    const bg = pageBg()
    if (!blackHolds) setStatusBar(bg)
    if (loaded) {
      localStorage.setItem('forge-palette', palette)
      localStorage.setItem('forge-bg-' + (dark ? 'dark' : 'light'), bg)
    }
  }, [dark, loaded, settings.accent, settings.palette, settings.cards, settings.corners])
}

function pageBg() {
  const root = document.documentElement
  return getComputedStyle(root).getPropertyValue('--bg').trim() || (root.classList.contains('dark') ? '#000000' : '#f2f3f5')
}
function setStatusBar(color: string) {
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', color))
}
let blackHolds = 0

/**
 * Full-screen camera views are black: the status bar on top turns black with them
 * (and back to the page colour when they close), so there is no light strip above the picture.
 */
export function useBlackStatusBar(on = true) {
  useEffect(() => {
    if (!on) return
    blackHolds++
    const root = document.documentElement
    setStatusBar('#000000')
    root.style.background = '#000000'
    return () => {
      if (--blackHolds > 0) return
      root.style.background = ''
      setStatusBar(pageBg())
    }
  }, [on])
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
