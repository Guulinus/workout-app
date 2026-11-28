import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { DEFAULT_SETTINGS, db } from '@/db/db'
import { loadCatalog } from '@/lib/exercises'
import type { Exercise, Settings } from '@/lib/types'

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
export function useApplyTheme(settings: Settings) {
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && systemDark)
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--adj-top', `${settings.adjTop ?? 0}px`)
    root.style.setProperty('--adj-bottom', `${settings.adjBottom ?? 0}px`)
  }, [settings.adjTop, settings.adjBottom])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.style.setProperty('--accent', settings.accent)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#f2f3f5')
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
 * iOS home-screen apps differ between versions:
 * - some report a top inset of 0, which puts buttons under the clock
 * - iOS 26 blurs a band below the status bar, so buttons need extra room
 * - some already end the viewport above the home indicator and still report
 *   a bottom inset, which made the tab bar float too high (inset counted twice)
 * Measure once at start and correct the CSS variables.
 */
export function applySafeAreaFallback() {
  const probe = (prop: 'top' | 'bottom') => {
    const el = document.createElement('div')
    el.style.cssText = `position:fixed;left:0;${prop}:0;height:env(safe-area-inset-${prop},0px);visibility:hidden;pointer-events:none`
    document.body.appendChild(el)
    const h = el.getBoundingClientRect().height
    el.remove()
    return h
  }
  const ios = /iPhone|iPod/.test(navigator.userAgent)
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches
  if (!ios || !standalone) return
  const root = document.documentElement.style
  const top = probe('top')
  if (top < 20) root.setProperty('--safe-top-min', screen.height >= 852 ? '59px' : '47px')
  // room for the iOS 26 status bar blur
  root.setProperty('--safe-top-extra', '14px')
  // iOS 26 bug: with the translucent status bar the window is shorter than the
  // screen by about the status bar height, leaving a black band at the bottom.
  // Extend all full-screen layers by the missing height (only in portrait).
  const fixGap = () => {
    const portrait = window.innerHeight > window.innerWidth
    const gap = portrait ? Math.max(0, Math.round(screen.height - window.innerHeight)) : 0
    root.setProperty('--vh-gap', gap >= 20 && gap <= 80 ? `${gap}px` : '0px')
  }
  fixGap()
  window.addEventListener('resize', fixGap)
}
