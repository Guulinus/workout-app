import type { RankGroup } from '@/features/progress/ranks'
import type { Product } from '@/features/nutrition/products'
import { create } from 'zustand'
import type { Food, Meal } from '@/lib/types'

export type Tab = 'today' | 'training' | 'nutrition' | 'progress' | 'profile'

export type Route =
  | { name: 'root' }
  | { name: 'library'; pick?: { dayId: string; index: number } }
  | { name: 'exercise'; id: string }
  | { name: 'planDay'; dayId: string }
  | { name: 'history' }
  | { name: 'session'; id: string }
  | { name: 'planSettings' }
  | { name: 'editProfile' }
  | { name: 'avatar' }
  | { name: 'equipment' }
  | { name: 'appearance' }
  | { name: 'trainingSettings' }
  | { name: 'data' }
  | { name: 'tools' }
  | { name: 'display' }
  | { name: 'addFood'; meal: Meal; date: string; mode?: 'search' | 'barcode' | 'photo' | 'quick'; code?: string }
  | { name: 'food'; food: Food; meal: Meal; date: string; entryId?: string; grams?: number }
  | { name: 'product'; product: Product }
  | { name: 'nutritionGoals' }
  | { name: 'mealPlan' }
  | { name: 'recipes'; pick?: { date: string; meal: Meal } }
  | { name: 'recipe'; id: string; pick?: { date: string; meal: Meal } }
  | { name: 'recipeEdit'; id?: string; copyOf?: string }
  | { name: 'shopping' }
  | { name: 'badges' }
  | { name: 'challenges' }
  | { name: 'skills' }
  | { name: 'physique' }
  | { name: 'posture' }
  | { name: 'habits' }
  | { name: 'strengthTest' }
  | { name: 'skill'; id: string }
  | { name: 'records' }
  | { name: 'photos' }
  | { name: 'timer' }
  | { name: 'settings' }
  | { name: 'ranks' }
  | { name: 'rankGroup'; group: RankGroup }
  | { name: 'level' }
  | { name: 'notify' }

/** A screen in a tab's stack. `k` is a stable key for animations. */
export interface Entry {
  k: number
  route: Route
}

let seq = 1
const entry = (route: Route): Entry => ({ k: seq++, route })
const root = (): Entry[] => [entry({ name: 'root' })]

interface NavState {
  tab: Tab
  /** tabs that were opened at least once (kept mounted afterwards) */
  visited: Tab[]
  stacks: Record<Tab, Entry[]>
  setTab: (t: Tab) => void
  push: (r: Route) => void
  pop: () => void
  popToRoot: () => void
  /** Workout player is a full-screen layer over everything */
  workout: { dayId?: string; free?: boolean; skill?: string; template?: string } | null
  openWorkout: (w: { dayId?: string; free?: boolean; skill?: string; template?: string }) => void
  closeWorkout: () => void
}

export const useNav = create<NavState>((set) => ({
  tab: 'today',
  visited: ['today'],
  stacks: { today: root(), training: root(), nutrition: root(), progress: root(), profile: root() },
  setTab: (t) =>
    set((s) => {
      // tapping the active tab pops back to its first screen (like iOS)
      if (s.tab === t) return { stacks: { ...s.stacks, [t]: s.stacks[t].slice(0, 1) } }
      return { tab: t, visited: s.visited.includes(t) ? s.visited : [...s.visited, t] }
    }),
  push: (r) => set((s) => ({ stacks: { ...s.stacks, [s.tab]: [...s.stacks[s.tab], entry(r)] } })),
  pop: () =>
    set((s) => {
      const st = s.stacks[s.tab]
      if (st.length <= 1) return s
      return { stacks: { ...s.stacks, [s.tab]: st.slice(0, -1) } }
    }),
  popToRoot: () => set((s) => ({ stacks: { ...s.stacks, [s.tab]: s.stacks[s.tab].slice(0, 1) } })),
  workout: null,
  openWorkout: (w) => set({ workout: w }),
  closeWorkout: () => set({ workout: null }),
}))

/** Push a route inside a specific tab (switching to it). */
export function goTo(tab: Tab, r: Route) {
  useNav.setState((s) => ({
    tab,
    visited: s.visited.includes(tab) ? s.visited : [...s.visited, tab],
    stacks: { ...s.stacks, [tab]: [...s.stacks[tab], entry(r)] },
  }))
}
