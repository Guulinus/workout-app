import { create } from 'zustand'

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
  | { name: 'equipment' }
  | { name: 'appearance' }
  | { name: 'trainingSettings' }
  | { name: 'data' }
  | { name: 'tools' }

interface NavState {
  tab: Tab
  stacks: Record<Tab, Route[]>
  dir: 1 | -1
  setTab: (t: Tab) => void
  push: (r: Route) => void
  pop: () => void
  /** Workout player is a full-screen layer over everything */
  workout: { dayId?: string; free?: boolean } | null
  openWorkout: (w: { dayId?: string; free?: boolean }) => void
  closeWorkout: () => void
}

const root = (): Route[] => [{ name: 'root' }]

export const useNav = create<NavState>((set) => ({
  tab: 'today',
  stacks: { today: root(), training: root(), nutrition: root(), progress: root(), profile: root() },
  dir: 1,
  setTab: (t) =>
    set((s) => (s.tab === t ? { stacks: { ...s.stacks, [t]: root() }, dir: -1 } : { tab: t, dir: 1 })),
  push: (r) => set((s) => ({ stacks: { ...s.stacks, [s.tab]: [...s.stacks[s.tab], r] }, dir: 1 })),
  pop: () =>
    set((s) => {
      const st = s.stacks[s.tab]
      if (st.length <= 1) return s
      return { stacks: { ...s.stacks, [s.tab]: st.slice(0, -1) }, dir: -1 }
    }),
  workout: null,
  openWorkout: (w) => set({ workout: w }),
  closeWorkout: () => set({ workout: null }),
}))

/** Push a route inside a specific tab (switching to it). */
export function goTo(tab: Tab, r: Route) {
  useNav.setState((s) => ({ tab, stacks: { ...s.stacks, [tab]: [...s.stacks[tab], r] }, dir: 1 }))
}
