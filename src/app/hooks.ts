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
 * Some iOS versions report a safe-area-inset-top of 0 for home-screen apps,
 * which puts buttons under the clock. Measure it once and set a sensible minimum.
 */
export function applySafeAreaFallback() {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none'
  document.body.appendChild(probe)
  const top = probe.getBoundingClientRect().height
  probe.remove()
  const ios = /iPhone|iPod/.test(navigator.userAgent)
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches
  if (ios && standalone && top < 20) {
    // Dynamic Island phones (≥ 852 pt tall) have a taller status bar than notch phones
    document.documentElement.style.setProperty('--safe-top-min', screen.height >= 852 ? '59px' : '47px')
  }
}
