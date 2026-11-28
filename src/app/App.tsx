import { AnimatePresence, motion } from 'motion/react'
import { Apple, Dumbbell, LineChart, Sun, UserRound, type LucideIcon } from 'lucide-react'
import { useActivePlan, useApplyTheme, useCatalogStore, useProfile, useSettings } from './hooks'
import { useNav, type Route, type Tab } from './nav'
import { Onboarding } from '@/features/onboarding/Onboarding'
import { TodayScreen } from '@/features/today/TodayScreen'
import { HistoryScreen, PickExerciseScreen, PlanDayScreen, PlanSettingsScreen, SessionScreen, ToolsScreen, TrainingScreen } from '@/features/training/TrainingScreens'
import { LibraryScreen } from '@/features/exercises/LibraryScreen'
import { ExerciseDetail } from '@/features/exercises/ExerciseDetail'
import { WorkoutPlayer } from '@/features/workout/WorkoutPlayer'
import { NutritionScreen, ProgressScreen } from '@/features/progress/ProgressScreen'
import { AppearanceScreen, DataScreen, EditProfileScreen, EquipmentScreen, ProfileScreen, TrainingSettingsScreen } from '@/features/profile/ProfileScreens'
import { useWorkout } from '@/features/workout/workoutStore'
import { cx } from '@/ui'

const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'today', label: 'Heute', icon: Sun },
  { id: 'training', label: 'Training', icon: Dumbbell },
  { id: 'nutrition', label: 'Ernährung', icon: Apple },
  { id: 'progress', label: 'Fortschritt', icon: LineChart },
  { id: 'profile', label: 'Profil', icon: UserRound },
]

function RootScreen({ tab }: { tab: Tab }) {
  switch (tab) {
    case 'today':
      return <TodayScreen />
    case 'training':
      return <TrainingScreen />
    case 'nutrition':
      return <NutritionScreen />
    case 'progress':
      return <ProgressScreen />
    case 'profile':
      return <ProfileScreen />
  }
}

function RouteView({ route, tab }: { route: Route; tab: Tab }) {
  switch (route.name) {
    case 'root':
      return <RootScreen tab={tab} />
    case 'library':
      return route.pick ? <PickExerciseScreen dayId={route.pick.dayId} /> : <LibraryScreen back />
    case 'exercise':
      return <ExerciseDetail id={route.id} />
    case 'planDay':
      return <PlanDayScreen dayId={route.dayId} />
    case 'planSettings':
      return <PlanSettingsScreen />
    case 'history':
      return <HistoryScreen />
    case 'session':
      return <SessionScreen id={route.id} />
    case 'tools':
      return <ToolsScreen />
    case 'editProfile':
      return <EditProfileScreen />
    case 'equipment':
      return <EquipmentScreen />
    case 'appearance':
      return <AppearanceScreen />
    case 'trainingSettings':
      return <TrainingSettingsScreen />
    case 'data':
      return <DataScreen />
  }
}

function TabBar() {
  const { tab, setTab } = useNav()
  const running = useWorkout((s) => s.session)
  const openWorkout = useNav((s) => s.openWorkout)
  return (
    <nav className="pb-safe absolute inset-x-0 bottom-0 z-30 border-t border-[color:var(--line)] bg-[var(--bar)] backdrop-blur-xl backdrop-saturate-150">
      {running && (
        <button onClick={() => openWorkout({})} className="flex h-11 w-full items-center gap-2 border-b border-[color:var(--line)] px-4 text-left">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent)]" />
          <span className="flex-1 truncate text-[15px] font-medium">{running.dayName} läuft</span>
          <span className="text-[15px] font-semibold text-[color:var(--accent)]">Öffnen</span>
        </button>
      )}
      <div className="flex h-[54px] items-stretch">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={cx('flex flex-1 flex-col items-center justify-center gap-0.5 pt-1', tab === t.id ? 'text-[color:var(--accent)]' : 'text-[color:var(--ink-3)]')} aria-current={tab === t.id ? 'page' : undefined}>
            <t.icon size={25} strokeWidth={tab === t.id ? 2.4 : 2} />
            <span className="text-[10.5px] font-medium">{t.label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}

export function App() {
  const settings = useSettings()
  useApplyTheme(settings)
  const profile = useProfile()
  const plan = useActivePlan()
  const error = useCatalogStore((s) => s.error)
  const { tab, stacks, dir, workout } = useNav()

  if (profile === null || plan === null) return <div className="fixed inset-0 bg-[var(--bg)]" />
  if (!profile || !plan) return <Onboarding />

  const stack = stacks[tab]
  const top = stack[stack.length - 1]
  return (
    <div className="fixed inset-0 overflow-hidden bg-[var(--bg)]">
      {error && <div className="pt-safe absolute inset-x-0 top-0 z-50 bg-[var(--color-danger)] px-4 py-2 text-center text-[14px] text-white">{error}</div>}
      <AnimatePresence initial={false} custom={dir} mode="popLayout">
        <motion.div
          key={`${tab}-${stack.length}-${top.name}`}
          custom={dir}
          className="absolute inset-0 bg-[var(--bg)]"
          variants={{
            enter: (d: number) => ({ x: d > 0 && stack.length > 1 ? '100%' : '-25%', opacity: d > 0 && stack.length > 1 ? 1 : 0 }),
            center: { x: 0, opacity: 1 },
            exit: (d: number) => ({ x: d > 0 ? '-25%' : '100%', opacity: d > 0 ? 0.6 : 1, zIndex: d > 0 ? 0 : 2 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ type: 'spring', damping: 36, stiffness: 360 }}
        >
          <RouteView route={top} tab={tab} />
        </motion.div>
      </AnimatePresence>
      <TabBar />
      {workout && <WorkoutPlayer />}
    </div>
  )
}
