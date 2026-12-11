import { HabitAutoSync, HabitsScreen } from '@/features/habits/HabitScreens'
import { SkillScreen, SkillsScreen } from '@/features/skills/SkillScreens'
import { ChallengesScreen } from '@/features/progress/ChallengeViews'
import { motion } from 'motion/react'
import { Suspense, memo, startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Apple, Dumbbell, LineChart, Sun, UserRound, type LucideIcon } from 'lucide-react'
import { useActivePlan, useApplyTheme, useCatalogStore, useProfile, useSetting } from './hooks'
import { useNav, type Entry, type Route, type Tab } from './nav'
import { lazyPart, prefetchLazyParts } from './lazy'
import { NotifySync } from './NotifySync'
import { Onboarding } from '@/features/onboarding/Onboarding'
import { TodayScreen } from '@/features/today/TodayScreen'
import { HistoryScreen, PickExerciseScreen, PlanDayScreen, PlanSettingsScreen, SessionScreen, ToolsScreen, TrainingScreen } from '@/features/training/TrainingScreens'
import { LibraryScreen } from '@/features/exercises/LibraryScreen'
import { ExerciseDetail } from '@/features/exercises/ExerciseDetail'
import { WorkoutPlayer } from '@/features/workout/WorkoutPlayer'
import { BadgesScreen, PhotosScreen, ProgressScreen, RecordsScreen } from '@/features/progress/ProgressScreen'
import { TimerScreen } from '@/features/training/TimerScreen'
import { SettingsScreen } from '@/features/profile/SettingsScreen'
import { RankGroupScreen, RankSync, RanksScreen } from '@/features/progress/RankViews'
import { LevelScreen } from '@/features/progress/LevelScreen'
import { AddFoodScreen, FoodScreen, NutritionGoalsScreen, NutritionScreen, TargetsSync } from '@/features/nutrition/NutritionScreens'
import { AppearanceScreen, DataScreen, DisplayInfoScreen, EditProfileScreen, EquipmentScreen, ProfileScreen, TrainingSettingsScreen } from '@/features/profile/ProfileScreens'
import { useWorkout } from '@/features/workout/workoutStore'
import { haptic } from '@/lib/haptics'
import { cx } from '@/ui'
import { ErrorBoundary, Toasts } from '@/ui/feedback'

// rarely opened screens: loaded on demand, prefetched in idle time after start-up
const mealPlan = () => import('@/features/mealplan/MealPlanScreens')
const NotifyScreen = lazyPart(() => import('@/features/profile/NotifyScreen'), 'NotifyScreen')
const PhysiqueScreen = lazyPart(() => import('@/features/assess/PhysiqueScreen'), 'PhysiqueScreen')
const PostureScreen = lazyPart(() => import('@/features/assess/PostureScreen'), 'PostureScreen')
const StrengthTestScreen = lazyPart(() => import('@/features/assess/StrengthTestScreen'), 'StrengthTestScreen')
const AvatarScreen = lazyPart(() => import('@/features/avatar/AvatarScreen'), 'AvatarScreen')
const ProductScreen = lazyPart(() => import('@/features/nutrition/ProductScreen'), 'ProductScreen')
const MealPlanScreen = lazyPart(mealPlan, 'MealPlanScreen')
const RecipesScreen = lazyPart(mealPlan, 'RecipesScreen')
const RecipeScreen = lazyPart(mealPlan, 'RecipeScreen')
const RecipeEditScreen = lazyPart(mealPlan, 'RecipeEditScreen')
const ShoppingScreen = lazyPart(mealPlan, 'ShoppingScreen')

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

// memo: when a screen is pushed on top, the one underneath must not re-render
const RouteView = memo(function RouteView({ route, tab }: { route: Route; tab: Tab }) {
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
    case 'avatar':
      return <AvatarScreen />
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
    case 'notify':
      return <NotifyScreen />
    case 'rankGroup':
      return <RankGroupScreen group={route.group} />
    case 'level':
      return <LevelScreen />
  }
})

// iOS-like push/pop. The slides run as Web Animations on the GPU (compositor), so they stay
// at full frame rate even while React is busy building the new screen.
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const DURATION = 420
const PARALLAX = -28 // % the screen underneath moves left
const reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Slide an element horizontally to `toPct` % of its width, starting from wherever it is right now. */
function slide(el: HTMLElement, toPct: number, ms = DURATION, done?: () => void) {
  const w = el.offsetWidth || window.innerWidth
  const cur = getComputedStyle(el).transform
  const fromPx = cur && cur !== 'none' ? new DOMMatrixReadOnly(cur).m41 : 0
  const toPx = (toPct / 100) * w
  for (const a of el.getAnimations()) a.cancel()
  el.style.transform = toPct ? `translate3d(${toPct}%,0,0)` : ''
  if (reduceMotion || Math.abs(fromPx - toPx) < 0.5) {
    done?.()
    return
  }
  // no backdrop blur on a sliding screen (see index.css): the most expensive thing for iOS to draw
  el.dataset.moving = ''
  const anim = el.animate([{ transform: `translate3d(${fromPx}px,0,0)` }, { transform: `translate3d(${toPx}px,0,0)` }], { duration: ms, easing: EASE })
  const end = () => {
    if (!el.getAnimations().some((a) => a !== anim && a.playState === 'running')) delete el.dataset.moving
  }
  anim.onfinish = () => {
    end()
    done?.()
  }
  anim.oncancel = end
}

/** One pushed screen. The top screen can be dragged back from the left edge. */
function StackScreen({ e, tab, depth, top, leaving, animateIn, onGone }: { e: Entry; tab: Tab; depth: number; top: number; leaving: boolean; animateIn: boolean; onGone: (k: number) => void }) {
  const pop = useNav((s) => s.pop)
  const ref = useRef<HTMLDivElement>(null)
  const isTop = !leaving && depth === top
  const covered = !leaving && depth === top - 1
  // screens further down are fully hidden; they stay mounted to keep scroll position
  const hidden = !leaving && depth < top - 1
  const mounted = useRef(false)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (!mounted.current) {
      mounted.current = true
      if (animateIn && depth > 0) {
        el.style.transform = 'translate3d(100%,0,0)'
        slide(el, 0)
      } else if (!isTop) el.style.transform = `translate3d(${PARALLAX}%,0,0)`
      return
    }
    if (leaving) {
      let gone = false
      const finish = () => {
        if (!gone) onGone(e.k)
        gone = true
      }
      slide(el, 100, DURATION * 0.85, finish)
      // safety net, e.g. when the tab is hidden while the animation runs
      const t = setTimeout(finish, DURATION + 200)
      return () => clearTimeout(t)
    }
    slide(el, isTop ? 0 : PARALLAX)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTop, leaving])

  // edge swipe back: follows the finger directly, then finishes with a slide
  const onEdge = (ev: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current
    if (!el) return
    const prev = el.previousElementSibling as HTMLElement | null
    for (const a of [...el.getAnimations(), ...(prev?.getAnimations() ?? [])]) a.finish()
    const w = el.offsetWidth
    const x0 = ev.clientX
    let dx = 0
    let v = 0
    let lx = x0
    let lt = performance.now()
    const strip = ev.currentTarget
    try {
      strip.setPointerCapture(ev.pointerId)
    } catch {
      /* pointer already gone */
    }
    const move = (m: PointerEvent) => {
      dx = Math.max(0, m.clientX - x0)
      const now = performance.now()
      v = 0.7 * v + 0.3 * ((m.clientX - lx) / Math.max(1, now - lt))
      lx = m.clientX
      lt = now
      el.style.transform = `translate3d(${dx}px,0,0)`
      if (prev) prev.style.transform = `translate3d(${(PARALLAX / 100) * w * (1 - dx / w)}px,0,0)`
    }
    const up = () => {
      strip.removeEventListener('pointermove', move)
      strip.removeEventListener('pointerup', up)
      strip.removeEventListener('pointercancel', up)
      if (dx > w * 0.35 || (v > 0.4 && dx > 20)) pop()
      else {
        slide(el, 0, 260)
        if (prev) slide(prev, PARALLAX, 260)
      }
    }
    strip.addEventListener('pointermove', move)
    strip.addEventListener('pointerup', up)
    strip.addEventListener('pointercancel', up)
  }

  return (
    <div
      ref={ref}
      className={cx('page-bg absolute inset-0', hidden && 'invisible', (isTop || leaving) && depth > 0 && 'shadow-[-8px_0_24px_rgba(0,0,0,0.12)]')}
      style={{ zIndex: depth }}
      aria-hidden={!isTop}
    >
      {(covered || leaving) && <div className="pointer-events-auto absolute inset-0 z-40" />}
      <ErrorBoundary>
        <Suspense fallback={null}>
          <RouteView route={e.route} tab={tab} />
        </Suspense>
      </ErrorBoundary>
      {isTop && depth > 0 && <div className="absolute inset-y-0 left-0 z-40 w-5 touch-none" onPointerDown={onEdge} />}
    </div>
  )
}

function TabStack({ tab, active }: { tab: Tab; active: boolean }) {
  const stack = useNav((s) => s.stacks[tab])
  // popped screens stay mounted until their slide-out is done
  const [prev, setPrev] = useState(stack)
  const [leaving, setLeaving] = useState<Entry[]>([])
  if (prev !== stack) {
    setPrev(stack)
    const gone = prev.filter((x) => !stack.some((y) => y.k === x.k))
    if (gone.length) setLeaving((l) => [...l, ...gone.filter((g) => !l.some((x) => x.k === g.k))])
  }
  const ready = useRef(false)
  useEffect(() => {
    ready.current = true
  }, [])
  const onGone = useCallback((k: number) => setLeaving((l) => l.filter((x) => x.k !== k)), [])
  const top = stack.length - 1
  const list = [...stack.map((e) => ({ e, leaving: false })), ...leaving.map((e) => ({ e, leaving: true }))]
  return (
    <motion.div
      className={cx('absolute inset-0 overflow-hidden', !active && 'hidden')}
      // a short cross-fade when a tab becomes active feels smoother than a hard cut
      animate={{ opacity: active ? 1 : 0 }}
      initial={false}
      transition={{ duration: 0.16, ease: 'easeOut' }}
    >
      {list.map(({ e, leaving: l }, i) => (
        <StackScreen key={e.k} e={e} tab={tab} depth={i} top={top} leaving={l} animateIn={ready.current} onGone={onGone} />
      ))}
    </motion.div>
  )
}

function TabBar() {
  const { tab, setTab } = useNav()
  const running = useWorkout((s) => s.session)
  const openWorkout = useNav((s) => s.openWorkout)
  const labels = useSetting((s) => s.tabLabels) !== false
  const classic = useSetting((s) => s.tabStyle) === 'classic'
  return (
    <div className={cx('pointer-events-none absolute inset-x-0 z-30 flex flex-col items-stretch gap-2', classic ? 'bottom-0' : 'tabbar px-4')}>
      {running && tab !== 'today' && (
        <button
          onClick={() => openWorkout({})}
          className={cx('glass press pointer-events-auto mx-auto flex h-12 max-w-md items-center gap-3 rounded-full px-5 text-left', classic ? 'w-[calc(100%-2rem)]' : 'w-full')}
        >
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--accent)]" />
          <span className="flex-1 truncate text-[15px] font-semibold">{running.dayName} läuft</span>
          <span className="text-[15px] font-semibold text-[color:var(--accent)]">Öffnen</span>
        </button>
      )}
      <nav className={cx('glass pointer-events-auto relative flex w-full items-stretch', classic ? 'tabbar-classic !rounded-none !border-x-0 !border-b-0 px-2' : 'mx-auto h-[62px] max-w-md rounded-full p-1')}>
        {!classic && (
          // one pill that glides on the GPU (CSS transform), so it never waits for the new tab to render
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-1 left-1 rounded-full bg-[var(--fill)] transition-transform duration-[380ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ width: `calc((100% - 8px) / ${TABS.length})`, transform: `translate3d(${TABS.findIndex((t) => t.id === tab) * 100}%,0,0)` }}
          />
        )}
        {TABS.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => { if (tab !== t.id) haptic(); setTab(t.id) }}
              className={cx(
                'relative flex flex-1 flex-col items-center justify-center gap-[3px] rounded-full transition-colors duration-200',
                classic && 'h-[52px]',
                active ? 'text-[color:var(--accent)]' : 'text-[color:var(--ink)]',
              )}
              aria-current={active ? 'page' : undefined}
            >
              <t.icon size={labels ? 22 : 25} strokeWidth={active ? 2.3 : 1.9} className="relative" />
              {labels ? <span className="relative text-[10px] font-semibold leading-none">{t.label}</span> : <span className="sr-only">{t.label}</span>}
            </button>
          )
        })}
      </nav>
    </div>
  )
}

/** Keeps the player on screen while it slides away after closing. */
function WorkoutLayer() {
  const req = useNav((s) => s.workout)
  const [shown, setShown] = useState(req)
  if (req && req !== shown) setShown(req)
  const onGone = useCallback(() => setShown(null), [])
  if (!shown) return null
  return (
    <ErrorBoundary>
      <WorkoutPlayer req={shown} closing={!req} onGone={onGone} />
    </ErrorBoundary>
  )
}

/**
 * Builds the other tabs in the background after start-up, one by one in idle time and as an
 * interruptible transition, so the first tap on a tab shows it at once instead of stalling.
 */
function useWarmTabs(ready: boolean): Tab[] {
  const [warm, setWarm] = useState<Tab[]>([])
  useEffect(() => {
    if (!ready) return
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (h: number) => void }
    const order: Tab[] = ['training', 'progress', 'nutrition', 'profile']
    let i = 0
    let handle = 0
    let stopped = false
    const idle = (fn: () => void) => (w.requestIdleCallback ? w.requestIdleCallback(fn, { timeout: 4000 }) : window.setTimeout(fn, 700))
    const step = () => {
      if (stopped) return
      const t = order[i++]
      if (!t) return
      startTransition(() => setWarm((x) => (x.includes(t) ? x : [...x, t])))
      // give the phone a breather between two tabs
      handle = window.setTimeout(() => (handle = idle(step)), 400)
    }
    handle = window.setTimeout(() => (handle = idle(step)), 2000)
    return () => {
      stopped = true
      clearTimeout(handle)
      w.cancelIdleCallback?.(handle)
    }
  }, [ready])
  return warm
}

export function App() {
  useApplyTheme()
  const profile = useProfile()
  const plan = useActivePlan()
  const error = useCatalogStore((s) => s.error)
  const tab = useNav((s) => s.tab)
  const visited = useNav((s) => s.visited)
  const ready = !!profile && !!plan
  useEffect(() => {
    if (ready) prefetchLazyParts()
  }, [ready])
  const warm = useWarmTabs(ready)

  if (profile === null || plan === null)
    return (
      <div className="app-root grid place-items-center bg-[var(--bg)]">
        <motion.img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" className="h-20 w-20 rounded-[22px]" initial={{ transform: 'translate3d(0px, 0px, 0) scale(0.9) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} transition={{ duration: 0.4, delay: 0.15 }} />
      </div>
    )
  if (!profile || !plan) return <Onboarding />

  return (
    <div className="app-root page-bg overflow-hidden">
      {error && <div className="pt-safe absolute inset-x-0 top-0 z-50 bg-[var(--color-danger)] px-4 py-2 text-center text-[14px] text-white">{error}</div>}
      {TABS.filter((t) => visited.includes(t.id) || warm.includes(t.id)).map(({ id }) => (
        <TabStack key={id} tab={id} active={id === tab} />
      ))}
      <TabBar />
      <WorkoutLayer />
      <Toasts />
      <HabitAutoSync />
      <RankSync />
      <TargetsSync />
      <NotifySync />
    </div>
  )
}
