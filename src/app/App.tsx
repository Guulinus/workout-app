import { ProductScreen } from '@/features/nutrition/ProductScreen'
import { PhysiqueScreen } from '@/features/assess/PhysiqueScreen'
import { PostureScreen } from '@/features/assess/PostureScreen'
import { HabitAutoSync, HabitsScreen } from '@/features/habits/HabitScreens'
import { StrengthTestScreen } from '@/features/assess/StrengthTestScreen'
import { SkillScreen, SkillsScreen } from '@/features/skills/SkillScreens'
import { ChallengesScreen } from '@/features/progress/ChallengeViews'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { Apple, Dumbbell, LineChart, Sun, UserRound, type LucideIcon } from 'lucide-react'
import { useActivePlan, useApplyTheme, useCatalogStore, useProfile, useSettings } from './hooks'
import { useNav, type Entry, type Route, type Tab } from './nav'
import { Onboarding } from '@/features/onboarding/Onboarding'
import { TodayScreen } from '@/features/today/TodayScreen'
import { HistoryScreen, PickExerciseScreen, PlanDayScreen, PlanSettingsScreen, SessionScreen, ToolsScreen, TrainingScreen } from '@/features/training/TrainingScreens'
import { LibraryScreen } from '@/features/exercises/LibraryScreen'
import { ExerciseDetail } from '@/features/exercises/ExerciseDetail'
import { WorkoutPlayer } from '@/features/workout/WorkoutPlayer'
import { BadgesScreen, PhotosScreen, ProgressScreen, RecordsScreen } from '@/features/progress/ProgressScreen'
import { TimerScreen } from '@/features/training/TimerScreen'
import { SettingsScreen } from '@/features/profile/SettingsScreen'
import { RanksScreen } from '@/features/progress/RankViews'
import { useSettings as useAppSettings } from './hooks'
import { AddFoodScreen, FoodScreen, NutritionGoalsScreen, NutritionScreen } from '@/features/nutrition/NutritionScreens'
import { MealPlanScreen, RecipeEditScreen, RecipeScreen, RecipesScreen, ShoppingScreen } from '@/features/mealplan/MealPlanScreens'
import { AppearanceScreen, DataScreen, DisplayInfoScreen, EditProfileScreen, EquipmentScreen, ProfileScreen, TrainingSettingsScreen } from '@/features/profile/ProfileScreens'
import { useWorkout } from '@/features/workout/workoutStore'
import { haptic } from '@/lib/haptics'
import { cx } from '@/ui'
import { ErrorBoundary, Toasts } from '@/ui/feedback'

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
    case 'display':
      return <DisplayInfoScreen />
    case 'addFood':
      return <AddFoodScreen meal={route.meal} date={route.date} mode={route.mode} code={route.code} />
    case 'food':
      return <FoodScreen food={route.food} meal={route.meal} date={route.date} entryId={route.entryId} grams={route.grams} />
    case 'product':
      return <ProductScreen product={route.product} />
    case 'nutritionGoals':
      return <NutritionGoalsScreen />
    case 'mealPlan':
      return <MealPlanScreen />
    case 'recipes':
      return <RecipesScreen pick={route.pick} />
    case 'recipe':
      return <RecipeScreen id={route.id} pick={route.pick} />
    case 'recipeEdit':
      return <RecipeEditScreen id={route.id} copyOf={route.copyOf} />
    case 'shopping':
      return <ShoppingScreen />
    case 'badges':
      return <BadgesScreen />
    case 'challenges':
      return <ChallengesScreen />
    case 'skills':
      return <SkillsScreen />
    case 'physique':
      return <PhysiqueScreen />
    case 'posture':
      return <PostureScreen />
    case 'habits':
      return <HabitsScreen />
    case 'strengthTest':
      return <StrengthTestScreen />
    case 'skill':
      return <SkillScreen id={route.id} />
    case 'records':
      return <RecordsScreen />
    case 'photos':
      return <PhotosScreen />
    case 'timer':
      return <TimerScreen />
    case 'settings':
      return <SettingsScreen />
    case 'ranks':
      return <RanksScreen />
  }
}

// iOS-like push/pop curve
const EASE = [0.32, 0.72, 0, 1] as const
const DURATION = 0.42

/** One pushed screen. The top screen can be dragged back from the left edge. */
function StackScreen({ e, tab, depth, top }: { e: Entry; tab: Tab; depth: number; top: number }) {
  const pop = useNav((s) => s.pop)
  const drag = useDragControls()
  const isTop = depth === top
  const covered = depth === top - 1
  // screens further down are fully hidden; they stay mounted to keep scroll position
  const hidden = depth < top - 1
  return (
    <motion.div
      className={cx('absolute inset-0 bg-[var(--bg)]', hidden && 'invisible', isTop && depth > 0 && 'shadow-[-8px_0_24px_rgba(0,0,0,0.12)]')}
      style={{ zIndex: depth }}
      initial={depth === 0 ? false : { x: '100%' }}
      animate={{ x: isTop ? 0 : covered ? '-28%' : '-28%' }}
      exit={{ x: '100%', transition: { duration: DURATION * 0.85, ease: EASE } }}
      transition={{ duration: DURATION, ease: EASE }}
      drag={isTop && depth > 0 ? 'x' : false}
      dragListener={false}
      dragControls={drag}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={{ left: 0, right: 1 }}
      dragMomentum={false}
      onDragEnd={(_, info) => {
        if (info.offset.x > 110 || info.velocity.x > 500) pop()
      }}
      aria-hidden={!isTop}
    >
      {covered && <div className="pointer-events-auto absolute inset-0 z-40" />}
      <ErrorBoundary>
        <RouteView route={e.route} tab={tab} />
      </ErrorBoundary>
      {isTop && depth > 0 && <div className="absolute inset-y-0 left-0 z-40 w-5 touch-none" onPointerDown={(ev) => drag.start(ev)} />}
    </motion.div>
  )
}

function TabStack({ tab, active }: { tab: Tab; active: boolean }) {
  const stack = useNav((s) => s.stacks[tab])
  const top = stack.length - 1
  return (
    <motion.div
      className={cx('absolute inset-0 overflow-hidden', !active && 'hidden')}
      // a short cross-fade when a tab becomes active feels smoother than a hard cut
      animate={{ opacity: active ? 1 : 0 }}
      initial={false}
      transition={{ duration: 0.16, ease: 'easeOut' }}
    >
      <AnimatePresence initial={false}>
        {stack.map((e, i) => (
          <StackScreen key={e.k} e={e} tab={tab} depth={i} top={top} />
        ))}
      </AnimatePresence>
    </motion.div>
  )
}

function TabBar() {
  const { tab, setTab } = useNav()
  const running = useWorkout((s) => s.session)
  const openWorkout = useNav((s) => s.openWorkout)
  const labels = useAppSettings().tabLabels !== false
  return (
    <div className="tabbar pointer-events-none absolute inset-x-0 z-30 flex flex-col items-stretch gap-2 px-4">
      {running && tab !== 'today' && (
        <button
          onClick={() => openWorkout({})}
          className="glass press pointer-events-auto mx-auto flex h-12 w-full max-w-md items-center gap-3 rounded-full px-5 text-left"
        >
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--accent)]" />
          <span className="flex-1 truncate text-[15px] font-semibold">{running.dayName} läuft</span>
          <span className="text-[15px] font-semibold text-[color:var(--accent)]">Öffnen</span>
        </button>
      )}
      <nav className="glass pointer-events-auto mx-auto flex h-[62px] w-full max-w-md items-stretch rounded-full p-1">
        {TABS.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => { if (tab !== t.id) haptic(); setTab(t.id) }}
              className={cx(
                'relative flex flex-1 flex-col items-center justify-center gap-[3px] rounded-full transition-colors duration-200',
                active ? 'text-[color:var(--accent)]' : 'text-[color:var(--ink)]',
              )}
              aria-current={active ? 'page' : undefined}
            >
              {active && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-full bg-[var(--fill)]" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
              <t.icon size={labels ? 22 : 25} strokeWidth={active ? 2.3 : 1.9} className="relative" />
              {labels ? <span className="relative text-[10px] font-semibold leading-none">{t.label}</span> : <span className="sr-only">{t.label}</span>}
            </button>
          )
        })}
      </nav>
    </div>
  )
}

export function App() {
  const settings = useSettings()
  useApplyTheme(settings)
  const profile = useProfile()
  const plan = useActivePlan()
  const error = useCatalogStore((s) => s.error)
  const { tab, visited, workout } = useNav()

  if (profile === null || plan === null)
    return (
      <div className="app-root grid place-items-center bg-[var(--bg)]">
        <motion.img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" className="h-20 w-20 rounded-[22px]" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, delay: 0.15 }} />
      </div>
    )
  if (!profile || !plan) return <Onboarding />

  return (
    <div className="app-root overflow-hidden bg-[var(--bg)]">
      {error && <div className="pt-safe absolute inset-x-0 top-0 z-50 bg-[var(--color-danger)] px-4 py-2 text-center text-[14px] text-white">{error}</div>}
      {visited.map((t) => (
        <TabStack key={t} tab={t} active={t === tab} />
      ))}
      <TabBar />
      {workout && (
        <ErrorBoundary>
          <WorkoutPlayer />
        </ErrorBoundary>
      )}
      <Toasts />
      <HabitAutoSync />
    </div>
  )
}
