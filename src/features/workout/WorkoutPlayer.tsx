import { buildSkillSession, skillById } from '@/features/skills/skillLogic'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeftRight, Weight, BookmarkPlus, Camera, Check, ChevronLeft, Flame, ChevronRight, Info, Link2, MoreHorizontal, Pause, PenLine, Play, Plus, ShieldCheck, SkipForward, Trash2, Unlink, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useActivePlan, useCatalog, useNow, useProfile, useSettings } from '@/app/hooks'
import { useNav } from '@/app/nav'
import type { Exercise, Feedback, Session, SetLog } from '@/lib/types'
import { toast, undoable } from '@/ui/feedback'
import { beep, formatDuration, keepAwake, speak, unlockAudio } from '@/lib/device'
import { candidates } from '@/features/plan/generator'
import { warmupSets } from '@/features/plan/progression'
import { ExerciseImage } from '@/features/exercises/ExerciseImage'
import { ExerciseRow, LibraryScreen } from '@/features/exercises/LibraryScreen'
import { platesFor, targetLabel } from '@/features/training/TrainingScreens'
import { carryForward, setText } from '@/lib/sets'
import { Button, Row, Section, Sheet, cx } from '@/ui'
import { db, getSettings, saveSettings } from '@/db/db'
import { CameraCounter } from '@/features/camera/LazyCamera'
import { CAM_USED, preload } from '@/features/camera/engine'
import { haptic } from '@/lib/haptics'
import { buildSession, completeSession, freeSession, lastNote, lastPerformance, newExerciseEntry, templateSession, useWorkout } from './workoutStore'
import { afterSet, groupOf, linkNext, templateFrom, unlink } from './supersets'
import { WorkoutSummary, type SummaryData } from './WorkoutSummary'
import { GROUP_DE, computeRanks, step, tierOf } from '@/features/progress/ranks'
import { levelFromXp, totalXp, xpForSession } from '@/features/progress/xp'
import type { CelebrationData } from '@/features/progress/Celebration'

function NumInput({ value, onChange, step = 1, label, done }: { value: number | undefined; onChange: (v: number) => void; step?: number; label: string; done?: boolean }) {
  const [text, setText] = useState(value === undefined ? '' : String(value))
  useEffect(() => setText(value === undefined ? '' : String(value)), [value])
  return (
    <input
      aria-label={label}
      inputMode={step < 1 ? 'decimal' : 'numeric'}
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setText(e.target.value)
        const n = parseFloat(e.target.value.replace(',', '.'))
        if (!Number.isNaN(n)) onChange(n)
      }}
      className={cx('num h-10 w-full rounded-[10px] text-center text-[19px] font-semibold outline-none transition-colors', done ? 'bg-transparent' : 'bg-[var(--fill)] focus:ring-2 focus:ring-[var(--accent)]')}
    />
  )
}

/** The workout clock: only this tiny part re-renders every second, not the whole player. */
function Elapsed({ since }: { since: number }) {
  const now = useNow(1000)
  return <>{formatDuration(Math.max(0, Math.floor((now - since) / 1000)))}</>
}

function RestBar() {
  const { restUntil, restTotal, adjustRest, stopRest } = useWorkout()
  const settings = useSettings()
  const now = useNow(250)
  const left = restUntil ? Math.ceil((restUntil - now) / 1000) : 0
  const warned = useRef(false)
  useEffect(() => {
    if (!restUntil) return
    if (left === 3 && !warned.current) {
      warned.current = true
      beep(660, 120, settings.sounds)
    }
    if (left <= 0) {
      beep(990, 260, settings.sounds)
      speak('Weiter geht’s', settings.voice)
      warned.current = false
      stopRest()
    }
  }, [left, restUntil, settings.sounds, settings.voice, stopRest])
  return (
    <AnimatePresence>
      {restUntil && left > 0 && (
        <motion.div initial={{ transform: 'translateY(120px)' }} animate={{ transform: 'translateY(0px)' }} exit={{ transform: 'translateY(120px)' }} transition={{ type: 'spring', damping: 28, stiffness: 300 }} className="absolute inset-x-3 bottom-[calc(76px+var(--safe-bottom))] z-30 overflow-hidden rounded-[20px] bg-[#1d1d22] text-white shadow-2xl ring-1 ring-white/10 dark:bg-[#2c2c2e]">
          <div className="absolute inset-y-0 left-0 bg-[color-mix(in_srgb,var(--accent)_45%,transparent)] transition-[width] duration-300 ease-linear" style={{ width: `${(left / restTotal) * 100}%` }} />
          <div className="relative flex items-center gap-3 px-4 py-3">
            <div className="flex-1">
              <div className="text-[13px] font-medium opacity-70">Pause</div>
              <div className="num text-[34px] font-bold leading-none">{formatDuration(left)}</div>
            </div>
            <button onClick={() => adjustRest(-15)} className="press num h-10 rounded-full bg-white/15 px-3 text-[15px] font-semibold">−15</button>
            <button onClick={() => adjustRest(15)} className="press num h-10 rounded-full bg-white/15 px-3 text-[15px] font-semibold">+15</button>
            <button onClick={stopRest} aria-label="Pause überspringen" className="press grid h-10 w-10 place-items-center rounded-full bg-white text-[#1d1d22]"><SkipForward size={18} /></button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/**
 * Quick weight changes for the next open set, without the keyboard, plus which plates
 * go on each side of the bar (or the weight per dumbbell).
 */
function WeightPad({ ex, sets, onSet }: { ex: Exercise; sets: SetLog[]; onSet: (si: number, kg: number) => void }) {
  const si = sets.findIndex((s) => !s.done)
  if (si < 0) return null
  const kg = sets[si].weightKg ?? [...sets].reverse().find((s) => s.weightKg)?.weightKg ?? 0
  const barbell = ex.requires.includes('barbell')
  const bar = ex.requires.includes('ezbar') ? 10 : 20
  const step = barbell ? 2.5 : ex.requires.includes('dumbbell') || ex.requires.includes('kettlebell') ? 1 : 2.5
  const change = (d: number) => {
    haptic('light')
    onSet(si, Math.max(0, Math.round((kg + d) * 100) / 100))
  }
  const plates = barbell && kg >= bar ? platesFor(kg, bar) : []
  return (
    <div className="border-t border-[color:var(--line)] px-3 py-2.5">
      <div className="flex items-center gap-1.5">
        <span className="mr-1 text-[13px] font-medium text-[color:var(--ink-2)]">Satz {si + 1}</span>
        {[-step * 2, -step].map((d) => <button key={d} onClick={() => change(d)} className="press num h-9 flex-1 rounded-[10px] bg-[var(--fill)] text-[15px] font-semibold">−{Math.abs(d)}</button>)}
        <span className="num w-[4.5rem] text-center text-[17px] font-bold">{kg} kg</span>
        {[step, step * 2].map((d) => <button key={d} onClick={() => change(d)} className="press num h-9 flex-1 rounded-[10px] bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-[15px] font-semibold text-[color:var(--accent)]">+{d}</button>)}
      </div>
      {barbell && (
        <div className="mt-2 flex flex-wrap items-center gap-1 text-[13px] text-[color:var(--ink-2)]">
          <span>Pro Seite:</span>
          {kg < bar ? <span>leichter als die Stange ({bar} kg)</span> : plates.length ? plates.map((p, i) => <span key={i} className="num rounded-[6px] bg-[var(--fill)] px-1.5 py-0.5 font-semibold text-[color:var(--ink)]">{p}</span>) : <span>nur die Stange</span>}
          {kg >= bar && <span className="text-[color:var(--ink-3)]">(Stange {bar} kg)</span>}
        </div>
      )}
      {(ex.requires.includes('dumbbell') || ex.requires.includes('kettlebell')) && <div className="mt-1.5 text-[12px] text-[color:var(--ink-3)]">Gewicht pro Hantel</div>}
    </div>
  )
}

/** Countdown for time-based sets (plank etc.) */
function HoldTimer({ seconds, onDone, onCancel }: { seconds: number; onDone: () => void; onCancel: () => void }) {
  const settings = useSettings()
  const [start] = useState(() => Date.now() + 3000)
  const now = useNow(200)
  const elapsed = (now - start) / 1000
  const left = Math.ceil(seconds - elapsed)
  const fired = useRef<number | null>(null)
  useEffect(() => {
    if (elapsed < 0) {
      const c = Math.ceil(-elapsed)
      if (fired.current !== c) {
        fired.current = c
        beep(600, 100, settings.sounds)
      }
    } else if (fired.current !== 0) {
      fired.current = 0
      beep(990, 200, settings.sounds)
      speak('Los', settings.voice)
    }
    if (left <= 0) {
      beep(990, 400, settings.sounds)
      speak('Geschafft', settings.voice)
      onDone()
    }
  }, [elapsed, left, onDone, settings.sounds, settings.voice])
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[var(--bg)]">
      <div className="text-[17px] font-medium text-[color:var(--ink-2)]">{elapsed < 0 ? 'Bereit machen' : 'Halten'}</div>
      <div className="num text-[120px] font-bold leading-none">{elapsed < 0 ? Math.ceil(-elapsed) : left}</div>
      <Button variant="tinted" className="mt-10" icon={Pause} onClick={onCancel}>Abbrechen</Button>
    </div>
  )
}

// The player slides up and down as a Web Animation, so the compositor runs it at full frame
// rate while React builds the workout underneath.
const SHEET_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

function slideY(el: HTMLElement, toPct: number, ms: number, easing: string, done?: () => void) {
  const h = el.offsetHeight || window.innerHeight
  const cur = getComputedStyle(el).transform
  const fromPx = cur && cur !== 'none' ? new DOMMatrixReadOnly(cur).m42 : toPct ? 0 : h
  const toPx = (toPct / 100) * h
  for (const a of el.getAnimations()) a.cancel()
  el.style.transform = `translate3d(0,${toPct}%,0)`
  if (reduceMotion) {
    done?.()
    return
  }
  // no blur while moving: a moving backdrop blur is the most expensive thing for iOS to draw
  el.dataset.moving = ''
  const anim = el.animate([{ transform: `translate3d(0,${fromPx}px,0)` }, { transform: `translate3d(0,${toPx}px,0)` }], { duration: ms, easing })
  anim.onfinish = () => {
    delete el.dataset.moving
    done?.()
  }
}

type WorkoutReq = NonNullable<ReturnType<typeof useNav.getState>['workout']>

export function WorkoutPlayer({ req, closing, onGone }: { req: WorkoutReq; closing: boolean; onGone: () => void }) {
  const close = useNav((s) => s.closeWorkout)
  const rootRef = useRef<HTMLDivElement>(null)
  // work that has to wait until the player is out of sight (e.g. clearing a discarded workout)
  const afterClose = useRef<(() => void) | null>(null)
  const [canSlide, setCanSlide] = useState(false)
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    if (closing) {
      let gone = false
      const finish = () => {
        if (gone) return
        gone = true
        afterClose.current?.()
        onGone()
      }
      slideY(el, 100, 340, 'cubic-bezier(0.4, 0, 0.9, 0.6)', finish)
      const t = setTimeout(finish, 500)
      return () => clearTimeout(t)
    }
    if (canSlide) slideY(el, 0, 460, SHEET_EASE)
  }, [closing, onGone, canSlide])
  const plan = useActivePlan()
  const profile = useProfile()
  const catalog = useCatalog()
  const settings = useSettings()
  const w = useWorkout()
  const [last, setLast] = useState<Record<string, SetLog[] | undefined>>({})
  const [menu, setMenu] = useState(false)
  const [info, setInfo] = useState(false)
  const [swap, setSwap] = useState(false)
  /** exercises (by index) where you switched on extra weight (vest, belt) */
  const [vestOn, setVestOn] = useState<Record<number, boolean>>({})
  const [picker, setPicker] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [discard, setDiscard] = useState(false)
  const [hold, setHold] = useState<{ ei: number; si: number; seconds: number } | null>(null)
  const [cam, setCam] = useState<{ ei: number; si: number } | null>(null)
  const [summary, setSummary] = useState<SummaryData | null>(null)
  const [saveAs, setSaveAs] = useState<string | null>(null)

  // create the session once per opening (never again after finishing)
  const built = useRef(false)
  useEffect(() => {
    if (!req || built.current) return
    if (w.session) {
      built.current = true
      return
    }
    if (!catalog || (!req.free && !req.skill && !req.template && !plan)) return
    built.current = true
    if (req.skill) {
      // read the progress straight from the database: the settings hook may still be loading
      const skill = skillById(req.skill)
      void Promise.all([db.settings.get('app'), db.sessions.toArray()]).then(([st, all]) => {
        const p = st?.skills?.find((x) => x.id === req.skill)
        w.start(skill && p ? buildSkillSession(skill, p, all, catalog) : freeSession())
      })
    } else if (req.template) {
      const id = req.template
      void db.settings.get('app').then(async (st) => {
        const t = st?.templates?.find((x) => x.id === id)
        w.start(t ? await templateSession(t, catalog) : freeSession())
      })
    } else if (req.free) w.start(freeSession())
    else if (plan) void buildSession(plan, req.dayId ?? plan.days[plan.nextDay].id, catalog).then(w.start)
  }, [req, w, plan, catalog])

  useEffect(() => {
    if (!req) return
    void keepAwake(true)
    const onVis = () => document.visibilityState === 'visible' && keepAwake(true)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      void keepAwake(false)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [req])

  const session = w.session
  const cur = session?.exercises[w.current]
  // ready = the training and your last sets of the first exercise are there; at most 450 ms wait
  const ready = !!session && (!cur || cur.exerciseId in last)
  useEffect(() => {
    if (ready) setCanSlide(true)
  }, [ready])
  useEffect(() => {
    const t = setTimeout(() => setCanSlide(true), 450)
    return () => clearTimeout(t)
  }, [])
  const ex = cur ? catalog?.get(cur.exerciseId) : undefined

  // used the camera before: load the motion detection in the background so it opens instantly
  const hasSession = !!session
  useEffect(() => {
    if (!hasSession || !catalog || !localStorage.getItem(CAM_USED)) return
    const pushups = w.session?.exercises.some((e) => catalog.get(e.exerciseId)?.camera === 'pushup')
    const t = setTimeout(() => preload('pose', ...(pushups ? (['face'] as const) : [])), 1800)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSession, catalog])
  const idsKey = session?.exercises.map((e) => e.exerciseId).join(',') ?? ''
  useEffect(() => {
    if (!idsKey) return
    const missing = [...new Set(idsKey.split(','))].filter((id) => !(id in last))
    if (!missing.length) return
    void Promise.all(missing.map((id) => Promise.all([lastPerformance(id), lastNote(id)]))).then((res) => {
      setLast((m) => {
        const n = { ...m }
        missing.forEach((id, i) => { n[id] = res[i][0] })
        return n
      })
      // your note from last time comes along (until you change or clear it)
      missing.forEach((id, i) => {
        const note = res[i][1]
        const list = useWorkout.getState().session?.exercises ?? []
        const at = list.findIndex((e) => e.exerciseId === id && e.myNote === undefined)
        if (note && at >= 0) useWorkout.getState().setNote(at, note)
      })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey])

  const totals = useMemo(() => {
    const sets = session?.exercises.flatMap((e) => e.sets.filter((s) => s.done)) ?? []
    return { sets: sets.length, volume: Math.round(sets.reduce((a, s) => a + s.reps * (s.weightKg ?? 0), 0)) }
  }, [session])

  const completeSet = (si: number) => {
    if (!cur || !ex) return
    const s = cur.sets[si]
    if (s.done) {
      w.updateSet(w.current, si, { done: false })
      return
    }
    w.updateSet(w.current, si, { done: true })
    haptic('medium')
    // what you just did becomes the plan for the open sets below: same weight (also a vest), reps, seconds
    cur.sets.forEach((x, j) => {
      if (j > si && !x.done) {
        const patch = carryForward(s, x)
        if (patch) w.updateSet(w.current, j, patch)
      }
    })
    // where next: the superset partner (no rest), or rest and stay / move on
    const list = useWorkout.getState().session?.exercises ?? []
    const after = afterSet(list, w.current)
    if (!after) {
      speak('Letzter Satz geschafft. Stark!', settings.voice)
      return
    }
    const moving = after.next !== w.current
    const nx = catalog?.get(list[after.next]?.exerciseId ?? '')
    if (after.rest && settings.autoRest) {
      const rest = cur.target.restSec || settings.restDefaultSec
      w.startRest(rest)
      speak(moving ? `Pause. Als Nächstes ${nx?.title ?? ''}` : `Pause, ${rest} Sekunden`, settings.voice)
    } else if (moving && !after.rest) speak(`Weiter mit ${nx?.title ?? ''}`, settings.voice)
    // without auto rest a plain exercise only moves on once all its sets are done
    const inSuperset = groupOf(list, w.current).length > 1
    if (moving && (inSuperset || settings.autoRest || list[w.current].sets.every((x) => x.done))) w.setCurrent(after.next)
  }

  const saveTemplate = async (name: string) => {
    if (!session) return
    const t = templateFrom(session, name)
    const st = await getSettings()
    await saveSettings({ templates: [...(st.templates ?? []), t] })
    setSaveAs(null)
    haptic('medium')
    toast(`Vorlage „${t.name}“ gespeichert`)
  }

  const finishingRef = useRef(false)
  const finish = async (fb: Feedback) => {
    // a quick double tap must not complete the workout twice (plan would advance twice)
    if (!session || !catalog || finishingRef.current) return
    finishingRef.current = true
    const before = (await db.sessions.toArray()).filter((x) => x.endedAt)
    const me = profile ?? { weightKg: 75, sex: 'male' as const }
    const rankBefore = computeRanks(before, catalog, me)
    const xpBefore = totalXp(before)
    const notes = await completeSession(session, fb, catalog)
    const finished = (await db.sessions.get(session.id)) ?? { ...session, endedAt: Date.now() }
    const after = [...before, finished]
    const rankAfter = computeRanks(after, catalog, me)
    const xp = xpForSession(finished, before)
    // what to celebrate: overall rank step, newly reached muscle tiers, level up
    const celebrations: CelebrationData[] = []
    if (step(rankAfter.overall) > step(rankBefore.overall)) {
      const t = tierOf(rankAfter.overall)
      celebrations.push({ kind: 'rank', title: t.label, subtitle: 'Dein Gesamtrang ist gestiegen', score: rankAfter.overall, color: t.color })
    } else {
      const up = rankAfter.groups.find((g) => tierOf(g.score).index > tierOf(rankBefore.groups.find((b) => b.group === g.group)?.score ?? 0).index)
      if (up) {
        const t = tierOf(up.score)
        celebrations.push({ kind: 'rank', title: t.label, subtitle: `${GROUP_DE[up.group]} hat einen neuen Rang`, score: up.score, color: t.color })
      }
    }
    const lvBefore = levelFromXp(xpBefore).level
    const lvAfter = levelFromXp(xpBefore + xp.total).level
    if (lvAfter > lvBefore) celebrations.push({ kind: 'level', title: `Level ${lvAfter}`, subtitle: 'Weiter so, jedes Training zählt', level: lvAfter, color: 'var(--accent)' })
    setSummary({ notes, minutes: Math.round((Date.now() - session.startedAt) / 60000), ...totals, xp, xpBefore, rankBefore: rankBefore.overall, rankAfter: rankAfter.overall, celebrations })
    setFinishing(false)
    w.discard()
  }

  const alternatives = ex?.pattern && ex.pattern !== 'skill' && profile && catalog ? candidates(ex.pattern, profile, catalog).filter((e) => e.id !== ex.id) : []
  const lastSets = cur ? last[cur.exerciseId] : undefined
  const vest = !!cur && ex?.load === 'bodyweight' && (vestOn[w.current] ?? cur.sets.some((x) => (x.weightKg ?? 0) > 0))

  return (
    <div ref={rootRef} className={cx('page-bg fixed inset-0 z-40 flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.25)]', closing && 'pointer-events-none')} style={{ transform: 'translate3d(0,100%,0)' }} onPointerDown={unlockAudio}>
      {summary ? (
        <WorkoutSummary data={summary} onDone={close} />
      ) : (
        <>
          <header className="pt-safe border-b border-[color:var(--line)] bg-[var(--nav-bar)] backdrop-blur-xl">
            <div className="flex h-12 items-center px-2">
              <button onClick={close} aria-label="Minimieren" className="press p-2 text-[color:var(--accent)]"><ChevronLeft size={26} className="-rotate-90" /></button>
              <div className="flex-1 text-center">
                <div className="text-[13px] text-[color:var(--ink-2)]">{session?.dayName ?? 'Training'}</div>
                <div className="num text-[17px] font-semibold leading-tight">{session && <Elapsed since={session.startedAt} />}</div>
              </div>
              <button onClick={() => setMenu(true)} aria-label="Optionen" className="press p-2 text-[color:var(--accent)]"><MoreHorizontal size={24} /></button>
            </div>
            {session && session.exercises.length > 0 && (
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 pb-2.5">
                {session.exercises.map((e, i) => {
                  const done = e.sets.length > 0 && e.sets.every((s) => s.done)
                  const linked = !!e.group && session.exercises[i - 1]?.group === e.group
                  return (
                    <button key={i} onClick={() => w.setCurrent(i)} className={cx('press flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-medium', i === w.current ? 'bg-[var(--ink)] text-[color:var(--bg)]' : done ? 'bg-[color-mix(in_srgb,var(--color-sage)_18%,transparent)] text-[color:var(--color-sage)]' : 'bg-[var(--fill)]')}>
                      {linked && <Link2 size={13} className="-ml-1 opacity-70" aria-label="Supersatz mit der vorherigen" />}
                      {done && <Check size={14} strokeWidth={3} />}
                      <span className="max-w-[9rem] truncate">{catalog?.get(e.exerciseId)?.title}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </header>

          <div className="scroll-area flex-1 pb-[calc(170px+var(--safe-bottom))]">
            {!session && <p className="mt-20 text-center text-[color:var(--ink-2)]">Training wird vorbereitet …</p>}
            {session && session.exercises.length === 0 && (
              <div className="mx-8 mt-20 text-center">
                <div className="text-[20px] font-semibold">Leeres Training</div>
                <p className="mt-1 text-[15px] text-[color:var(--ink-2)]">Füge die erste Übung hinzu.</p>
                <Button className="mt-5" icon={Plus} onClick={() => setPicker(true)}>Übung hinzufügen</Button>
              </div>
            )}
            {cur && ex && (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={w.current} initial={{ opacity: 0, transform: 'translateX(30px)' }} animate={{ opacity: 1, transform: 'translateX(0px)' }} exit={{ opacity: 0, transform: 'translateX(-30px)' }} transition={{ duration: 0.2 }}>
                  <div className="mx-4 mt-4 flex gap-3.5">
                    <button onClick={() => setInfo(true)} className="press shrink-0" aria-label="Anleitung">
                      <ExerciseImage ex={ex} animate className="h-28 w-[168px]" rounded="rounded-[16px]" />
                    </button>
                    <div className="min-w-0 flex-1 py-1">
                      <div className="text-[13px] font-medium text-[color:var(--ink-2)]">Übung {w.current + 1} von {session!.exercises.length}</div>
                      {groupOf(session!.exercises, w.current).length > 1 && (
                        <div className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] px-2 py-0.5 text-[12px] font-semibold text-[color:var(--accent)]">
                          <Link2 size={12} className="shrink-0" />
                          <span className="truncate">Supersatz mit {groupOf(session!.exercises, w.current).filter((j) => j !== w.current).map((j) => catalog?.get(session!.exercises[j].exerciseId)?.title).join(', ')}</span>
                        </div>
                      )}
                      <h2 className="title-round text-[24px] font-bold leading-tight">{ex.title}</h2>
                      <div className="num mt-1 text-[15px] font-medium text-[color:var(--accent)]">{targetLabel(cur.target, ex)}{cur.note ? `, ${cur.note.toLowerCase()}` : ''}</div>
                      {session?.deload && <div className="text-[13px] text-[color:var(--color-sky)]">Erholungswoche</div>}
                    </div>
                  </div>
                  {lastSets && (
                    <p className="num mx-5 mt-3 text-[14px] text-[color:var(--ink-2)]">
                      Letztes Mal: {lastSets.map((s) => setText(s, ex)).join(', ')}
                    </p>
                  )}
                  {session && catalog && <WarmupHint ex={ex} entryIndex={w.current} session={session} catalog={catalog} />}

                  <label className="mx-4 mt-3 flex items-center gap-2 rounded-[12px] bg-[var(--fill)] px-3 focus-within:ring-2 focus-within:ring-[var(--accent)]">
                    <PenLine size={16} className="shrink-0 text-[color:var(--ink-3)]" />
                    <input
                      value={cur.myNote ?? ''}
                      onChange={(e) => w.setNote(w.current, e.target.value)}
                      placeholder="Notiz, z. B. Sitz auf Stufe 4"
                      enterKeyHint="done"
                      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                      className="h-10 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[color:var(--ink-3)]"
                    />
                  </label>

                  <div className="mx-4 mt-3 overflow-hidden rounded-[16px] bg-[var(--surface)] shadow-[var(--shadow-soft)]">
                    <div className="grid grid-cols-[2.2rem_1fr_1fr_3rem] items-center gap-2 px-3 pb-1 pt-2.5 text-[12px] font-medium text-[color:var(--ink-3)]">
                      <span>Satz</span>
                      <span className="text-center">{ex.load === 'weight' ? 'kg' : vest ? '+ kg' : ''}</span>
                      <span className="text-center">{ex.load === 'time' ? 'Sekunden' : 'Wdh.'}</span>
                      <span />
                    </div>
                    {cur.sets.map((s, si) => (
                      <div key={si} className={cx('grid grid-cols-[2.2rem_1fr_1fr_3rem] items-center gap-2 px-3 py-1.5 transition-colors', s.done && 'bg-[color-mix(in_srgb,var(--color-sage)_12%,transparent)]')}>
                        <button onClick={() => { if (s.done || cur.sets.length <= 1 || !session) return; const snap = session; const at = w.current; w.removeSet(w.current, si); undoable(`Satz ${si + 1} entfernt`, () => w.restore(snap, at)) }} className="num text-left text-[17px] font-semibold text-[color:var(--ink-2)]" aria-label={`Satz ${si + 1} entfernen`}>{si + 1}</button>
                        {ex.load === 'weight' ? (
                          <NumInput label={`Gewicht Satz ${si + 1}`} step={0.5} value={s.weightKg} done={s.done} onChange={(v) => w.updateSet(w.current, si, { weightKg: v })} />
                        ) : vest ? (
                          <NumInput label={`Zusatzgewicht Satz ${si + 1}`} step={0.5} value={s.weightKg} done={s.done} onChange={(v) => w.updateSet(w.current, si, { weightKg: v > 0 ? v : undefined })} />
                        ) : <span />}
                        {ex.load === 'time' ? (
                          <div className="flex items-center gap-1">
                            <NumInput label={`Sekunden Satz ${si + 1}`} value={s.seconds} done={s.done} onChange={(v) => w.updateSet(w.current, si, { seconds: v })} />
                            {!s.done && (
                              <button aria-label="Timer starten" onClick={() => setHold({ ei: w.current, si, seconds: s.seconds ?? 30 })} className="press grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-[color:var(--accent)]">
                                <Play size={18} />
                              </button>
                            )}
                          </div>
                        ) : (
                          <NumInput label={`Wiederholungen Satz ${si + 1}`} value={s.reps} done={s.done} onChange={(v) => w.updateSet(w.current, si, { reps: v })} />
                        )}
                        <button aria-label={s.done ? 'Satz zurücksetzen' : 'Satz abhaken'} onClick={() => completeSet(si)} className={cx('press grid h-10 w-12 place-items-center rounded-[10px] transition-colors', s.done ? 'bg-[var(--color-sage)] text-white' : 'bg-[var(--fill)] text-[color:var(--ink-3)]')}>
                          <motion.span key={s.done ? 'on' : 'off'} initial={s.done ? { transform: 'translate3d(0px, 0px, 0) scale(0.4) rotate(0deg)' } : false} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)' }} transition={{ type: 'spring', damping: 9, stiffness: 420 }}>
                            {s.camera ? <ShieldCheck size={22} strokeWidth={2.6} /> : <Check size={22} strokeWidth={3} />}
                          </motion.span>
                        </button>
                      </div>
                    ))}
                    {ex.load === 'weight' && <WeightPad ex={ex} sets={cur.sets} onSet={(si, kg) => w.updateSet(w.current, si, { weightKg: kg })} />}
                    <div className="flex border-t border-[color:var(--line)]">
                      <button onClick={() => w.addSet(w.current)} className="flex h-11 flex-1 items-center justify-center gap-1.5 text-[15px] font-medium text-[color:var(--accent)] active:bg-[var(--fill)]">
                        <Plus size={18} /> Satz hinzufügen
                      </button>
                      {ex.load === 'bodyweight' && (
                        <button
                          onClick={() => {
                            haptic('light')
                            if (vest) {
                              cur.sets.forEach((x, si) => !x.done && x.weightKg && w.updateSet(w.current, si, { weightKg: undefined }))
                              setVestOn((v) => ({ ...v, [w.current]: false }))
                            } else setVestOn((v) => ({ ...v, [w.current]: true }))
                          }}
                          aria-pressed={vest}
                          className={cx('flex h-11 flex-1 items-center justify-center gap-1.5 border-l border-[color:var(--line)] text-[15px] font-medium active:bg-[var(--fill)]', vest ? 'text-[color:var(--ink-2)]' : 'text-[color:var(--accent)]')}
                        >
                          <Weight size={17} /> {vest ? 'Ohne Zusatzgewicht' : 'Zusatzgewicht'}
                        </button>
                      )}
                    </div>
                    {vest && <p className="border-t border-[color:var(--line)] px-3 py-2 text-[12px] text-[color:var(--ink-3)]">Gewichtsweste, Dip-Gürtel oder Rucksack: trag das Extra-Gewicht ein. Es zählt für Fortschritt und Rang.</p>}
                  </div>

                  {cur.sets.some((x) => !x.done) && (
                    <div className="mx-4 mt-3" onPointerDown={() => preload(ex.camera === 'pushup' ? 'face' : 'pose')}>
                      <Button className="w-full" icon={Camera} onClick={() => setCam({ ei: w.current, si: cur.sets.findIndex((x) => !x.done) })}>
                        Mit Kamera {ex.load === 'time' ? 'messen' : 'zählen'}
                      </Button>
                      <p className="mt-1.5 text-center text-[13px] text-[color:var(--ink-3)]">Zählt alle offenen Sätze am Stück, mit Pause dazwischen. Du musst nicht aufstehen.</p>
                    </div>
                  )}
                  <div className="mx-4 mt-3 flex gap-2">
                    <Button size="md" variant="tinted" className="flex-1" icon={Info} onClick={() => setInfo(true)}>Anleitung</Button>
                    {alternatives.length > 0 && <Button size="md" variant="tinted" className="flex-1" icon={ArrowLeftRight} onClick={() => setSwap(true)}>Tauschen</Button>}
                  </div>
                </motion.div>
              </AnimatePresence>
            )}
          </div>

          <RestBar />

          <div className="pb-safe absolute inset-x-0 bottom-0 z-20 border-t border-[color:var(--line)] bg-[var(--bar)] px-4 pt-3 backdrop-blur-xl">
            <div className="mb-3 flex gap-2">
              <Button variant="tinted" className="w-14 !px-0" disabled={w.current === 0} onClick={() => w.setCurrent(w.current - 1)} aria-label="Vorherige Übung"><ChevronLeft size={22} /></Button>
              {session && w.current < session.exercises.length - 1 ? (
                <Button className="flex-1" onClick={() => w.setCurrent(w.current + 1)}>Nächste Übung <ChevronRight size={20} /></Button>
              ) : (
                <Button className="flex-1" disabled={!session || totals.sets === 0} onClick={() => setFinishing(true)}>Training beenden</Button>
              )}
            </div>
          </div>
        </>
      )}

      {cam && session && (() => {
        const entry = session.exercises[cam.ei]
        const cx2 = entry ? catalog?.get(entry.exerciseId) : undefined
        if (!entry || !cx2) return null
        // the goal is what stands in the set you start from (what you entered), not the plan's upper range
        const first = entry.sets[cam.si]
        const target = cx2.load === 'time' ? first?.seconds || entry.target.seconds || 30 : first?.reps || entry.target.repMin
        // all open sets of this exercise in a row, with the rest inside the camera view
        const open = entry.sets.map((s, i) => (!s.done && i >= cam.si ? i : -1)).filter((i) => i >= 0)
        const patch = (r: { reps: number; seconds: number; formScore: number; proofId: string }) => ({ ...(cx2.load === 'time' ? { seconds: r.seconds } : { reps: r.reps }), camera: true, formScore: r.formScore, proofId: r.proofId })
        return (
          <CameraCounter
            ex={cx2}
            target={target}
            sessionId={session.id}
            sets={Math.max(1, open.length)}
            restSec={entry.target.restSec || settings.restDefaultSec}
            onClose={() => setCam(null)}
            onSet={(r, i) => {
              if (open[i] !== undefined) w.updateSet(cam.ei, open[i], { ...patch(r), done: true })
            }}
            onDone={(r) => {
              const c = cam
              const si = open[open.length - 1] ?? c.si
              setCam(null)
              if (w.current !== c.ei) w.setCurrent(c.ei)
              w.updateSet(c.ei, si, patch(r))
              completeSet(si)
            }}
          />
        )
      })()}

      {hold && (
        <HoldTimer
          seconds={hold.seconds}
          onCancel={() => setHold(null)}
          onDone={() => {
            const h = hold
            setHold(null)
            if (w.current !== h.ei) w.setCurrent(h.ei)
            completeSet(h.si)
          }}
        />
      )}

      <Sheet open={menu} onClose={() => setMenu(false)} title="Training">
        <Section>
          <Row icon={Plus} iconColor="var(--color-sage)" title="Übung hinzufügen" onClick={() => { setMenu(false); setPicker(true) }} />
          {cur && <Row icon={Trash2} iconColor="var(--color-sun)" title="Aktuelle Übung entfernen" onClick={() => { const snap = session; const at = w.current; w.removeExercise(w.current); setMenu(false); if (snap) undoable(`${ex?.title ?? 'Übung'} entfernt`, () => w.restore(snap, at)) }} />}
          {cur && session && groupOf(session.exercises, w.current).length > 1 ? (
            <Row icon={Unlink} iconColor="var(--color-plum)" title="Supersatz auflösen" onClick={() => { w.setExercises(unlink(session.exercises, w.current)); setMenu(false) }} />
          ) : cur && session && w.current < session.exercises.length - 1 ? (
            <Row icon={Link2} iconColor="var(--color-plum)" title="Supersatz mit nächster Übung" subtitle={catalog?.get(session.exercises[w.current + 1].exerciseId)?.title} onClick={() => { w.setExercises(linkNext(session.exercises, w.current)); setMenu(false); haptic('light') }} />
          ) : null}
          {session && session.exercises.length > 0 && <Row icon={BookmarkPlus} iconColor="var(--color-sky)" title="Als Vorlage speichern" onClick={() => { setMenu(false); setSaveAs(session.dayName) }} />}
          <Row icon={Check} iconColor="var(--accent)" title="Training beenden" onClick={() => { setMenu(false); setFinishing(true) }} />
          <Row icon={X} iconColor="var(--color-danger)" title="Training verwerfen" destructive onClick={() => { setMenu(false); setDiscard(true) }} />
        </Section>
      </Sheet>

      <Sheet open={saveAs !== null} onClose={() => setSaveAs(null)} title="Als Vorlage speichern">
        <p className="mx-6 text-center text-[15px] text-[color:var(--ink-2)]">Übungen, Satzzahl, Supersätze und Notizen. Starten kannst du sie unter Training.</p>
        <div className="mx-4 mt-4">
          <input value={saveAs ?? ''} onChange={(e) => setSaveAs(e.target.value)} placeholder="Name, z. B. Mein Push-Tag" aria-label="Name der Vorlage" className="h-12 w-full rounded-[12px] bg-[var(--surface)] px-4 text-[17px] outline-none shadow-[var(--shadow-soft)] focus:ring-2 focus:ring-[var(--accent)]" />
          <Button className="mt-3 w-full" icon={BookmarkPlus} onClick={() => saveTemplate(saveAs ?? '')}>Speichern</Button>
        </div>
      </Sheet>

      <Sheet open={info} onClose={() => setInfo(false)} title={ex?.title}>
        {ex && (
          <>
            <div className="mx-4"><ExerciseImage ex={ex} animate className="aspect-[3/2] w-full" rounded="rounded-[18px]" /></div>
            <ol className="mx-5 mt-4 space-y-3">
              {(ex.stepsDe ?? ex.steps).map((s, i) => (
                <li key={i} className="flex gap-3"><span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--fill)] text-[13px] font-bold">{i + 1}</span><span className="text-[16px]">{s}</span></li>
              ))}
            </ol>
            {ex.mistakesDe && <p className="mx-5 mt-4 text-[15px] text-[color:var(--ink-2)]">Darauf achten: {ex.mistakesDe.join(', ')}.</p>}
          </>
        )}
      </Sheet>

      <Sheet open={swap} onClose={() => setSwap(false)} title="Übung tauschen">
        <p className="mx-6 mb-2 text-center text-[14px] text-[color:var(--ink-2)]">Gilt nur für dieses Training. Dauerhaft tauschst du im Plan.</p>
        <div className="mx-4 overflow-hidden rounded-[14px] bg-[var(--surface)]">
          {alternatives.map((a) => (
            <ExerciseRow key={a.id} ex={a} onClick={() => {
              if (!cur) return
              const entry = newExerciseEntry(a, cur.target.restSec)
              entry.target = { ...cur.target, exerciseId: a.id, weightKg: undefined, seconds: a.load === 'time' ? 30 : undefined }
              entry.sets = cur.sets.map((s) => ({ ...s, done: false, weightKg: a.load === 'weight' ? 0 : undefined, seconds: a.load === 'time' ? 30 : undefined }))
              w.replaceExercise(w.current, entry)
              setSwap(false)
            }} />
          ))}
        </div>
      </Sheet>

      <Sheet open={finishing} onClose={() => setFinishing(false)} title="Wie war das Training?">
        <p className="mx-6 text-center text-[15px] text-[color:var(--ink-2)]">Deine Antwort steuert, wie stark das nächste Training gesteigert wird.</p>
        <div className="mx-4 mt-4 space-y-2">
          {([['easy', 'Zu leicht', 'Nächstes Mal mehr'], ['right', 'Genau richtig', 'Normal steigern'], ['hard', 'Zu schwer', 'Belastung halten oder senken']] as const).map(([fb, l, t]) => (
            <button key={fb} onClick={() => finish(fb)} className="press flex w-full items-center justify-between rounded-[14px] bg-[var(--surface)] px-4 py-3.5 text-left shadow-[var(--shadow-soft)]">
              <span><span className="block text-[17px] font-semibold">{l}</span><span className="text-[14px] text-[color:var(--ink-2)]">{t}</span></span>
              <ChevronRight size={20} className="text-[color:var(--ink-3)]" />
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={discard} onClose={() => setDiscard(false)} title="Training verwerfen?">
        <p className="mx-6 text-center text-[15px] text-[color:var(--ink-2)]">Alle Sätze dieses Trainings werden gelöscht. Dein Plan bleibt unverändert.</p>
        <div className="mx-4 mt-5 space-y-2">
          <Button variant="danger" className="w-full" onClick={() => {
            // slide away with the workout still on screen, clear it once it is out of sight
            const id = session?.id
            afterClose.current = () => {
              if (id) void db.proofs.where('sessionId').equals(id).delete()
              useWorkout.getState().discard()
            }
            setDiscard(false)
            close()
          }}>Verwerfen</Button>
          <Button variant="plain" className="w-full" onClick={() => setDiscard(false)}>Weitertrainieren</Button>
        </div>
      </Sheet>

      {picker && (
        <div className="fixed inset-0 z-50 bg-[var(--bg)]">
          <LibraryScreen
            title="Übung hinzufügen"
            right={<button onClick={() => setPicker(false)} className="press p-2 text-[17px] font-semibold text-[color:var(--accent)]">Fertig</button>}
            onPick={(ex) => {
              if (!session) return
              setPicker(false)
              // reps and weights (also a vest) from the last time you did it
              void lastPerformance(ex.id).then((last) => w.addExercise(newExerciseEntry(ex, settings.restDefaultSec, last)))
            }}
          />
        </div>
      )}
    </div>
  )
}

/** Warm-up sets before the first two heavy compound lifts, until the first work set is done. */
function WarmupHint({ ex, entryIndex, session, catalog }: { ex: Exercise; entryIndex: number; session: Session; catalog: Map<string, Exercise> }) {
  const cur = session.exercises[entryIndex]
  const heavy = session.exercises
    .map((e, i) => ({ i, x: catalog.get(e.exerciseId) }))
    .filter(({ x }) => x?.load === 'weight' && x.mechanic === 'compound')
    .slice(0, 2)
    .some(({ i }) => i === entryIndex)
  if (!heavy || cur.sets.some((s) => s.done) || session.deload) return null
  const work = Math.max(...cur.sets.map((s) => s.weightKg ?? 0))
  const barbell = ex.requires.includes('barbell')
  const sets = warmupSets(work, barbell, barbell ? 2.5 : ex.requires.includes('dumbbell') ? 1 : 2.5)
  if (!sets.length) return null
  return (
    <div className="num mx-5 mt-2 flex items-center gap-1.5 text-[14px] text-[color:var(--ink-2)]">
      <Flame size={15} className="shrink-0 text-[color:var(--color-ember)]" />
      <span>Aufwärmen: {sets.map((x) => `${x.reps}×${x.kg.toLocaleString('de-CH')}`).join(', ')}</span>
    </div>
  )
}
