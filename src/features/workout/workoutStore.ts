import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { db } from '@/db/db'
import { uid, todayKey } from '@/lib/id'
import type { Exercise, Feedback, Plan, PlanExercise, Session, SessionExercise, SetLog, WorkoutTemplate } from '@/lib/types'
import { adjustForDay, advancePlan, isPlateau, progressExercise, readinessScore } from '@/features/plan/progression'
import { isDeloadWeek, nextBlock } from '@/features/plan/generator'
import { newRecords } from '@/features/progress/stats'
import type { Pattern } from '@/lib/types'

const FOCUS_PATTERNS: Record<string, Pattern[]> = {
  push: ['push_h', 'chest_iso', 'triceps'],
  pull: ['pull_v', 'pull_h', 'biceps'],
  legs: ['squat', 'lunge', 'hinge', 'legs_iso'],
  shoulders: ['push_v', 'shoulders'],
  core: ['core'],
}

export function focusToPatterns(focus: string[]): Set<Pattern> {
  return new Set(focus.flatMap((f) => FOCUS_PATTERNS[f] ?? []))
}

export interface ProgressNote {
  exerciseId: string
  title: string
  message: string
}

/** Last logged sets for an exercise (for "Letztes Mal" and pre-filling). */
export async function lastPerformance(exerciseId: string): Promise<SetLog[] | undefined> {
  const sessions = await db.sessions.orderBy('startedAt').reverse().limit(60).toArray()
  for (const s of sessions) {
    const e = s.exercises.find((x) => x.exerciseId === exerciseId && x.sets.some((st) => st.done))
    if (e) return e.sets.filter((st) => st.done)
  }
  return undefined
}

/** Your own note from the last time you did this exercise. */
export async function lastNote(exerciseId: string): Promise<string | undefined> {
  const sessions = await db.sessions.orderBy('startedAt').reverse().limit(60).toArray()
  for (const s of sessions) {
    const e = s.exercises.find((x) => x.exerciseId === exerciseId && x.myNote !== undefined)
    if (e) return e.myNote || undefined
  }
  return undefined
}

/** Extra weight (vest, belt) on bodyweight exercises: from the plan or from last time. */
function extraKg(t: PlanExercise, last: SetLog[] | undefined, i: number): number | undefined {
  const kg = t.weightKg ?? last?.[i]?.weightKg ?? last?.find((s) => s.weightKg)?.weightKg
  return kg && kg > 0 ? kg : undefined
}

function initialSets(t: PlanExercise, ex: Exercise | undefined, last?: SetLog[]): SetLog[] {
  return Array.from({ length: t.sets }, (_, i) => ({
    reps: ex?.load === 'time' ? 1 : (last?.[i]?.reps ?? t.repMin),
    weightKg: ex?.load === 'weight' ? (t.weightKg ?? last?.[i]?.weightKg ?? 0) : ex?.load === 'bodyweight' ? extraKg(t, last, i) : undefined,
    seconds: ex?.load === 'time' ? (t.seconds ?? 30) : undefined,
    done: false,
  }))
}

export async function buildSession(plan: Plan, dayId: string, catalog: Map<string, Exercise>): Promise<Session> {
  const day = plan.days.find((d) => d.id === dayId) ?? plan.days[plan.nextDay]
  const r = await db.readiness.get(todayKey())
  const readiness = r ? readinessScore(r.sleep, r.energy, r.soreness) : undefined
  const deload = isDeloadWeek(plan)
  const st = await db.settings.get('app')
  const focusPatterns = focusToPatterns([...(st?.focus ?? []), ...(st?.physiqueFocus ?? [])])
  const exercises: SessionExercise[] = []
  for (const pe of day.exercises) {
    const ex = catalog.get(pe.exerciseId)
    let target = adjustForDay(pe, { deload, readiness })
    // strength test and physique scan focus: one extra set (not in deload weeks)
    if (!deload && ex?.pattern && focusPatterns.has(ex.pattern) && !pe.seconds) target = { ...target, sets: Math.min(5, target.sets + 1) }
    const last = await lastPerformance(pe.exerciseId)
    exercises.push({ exerciseId: pe.exerciseId, target, sets: initialSets(target, ex, last) })
  }
  return { id: uid(), planId: plan.id, dayId: day.id, dayName: day.name, startedAt: Date.now(), exercises, readiness, deload }
}

/** A workout from one of your templates. Not part of the plan, so the plan does not move on. */
export async function templateSession(t: WorkoutTemplate, catalog: Map<string, Exercise>): Promise<Session> {
  const exercises: SessionExercise[] = []
  for (const e of t.exercises) {
    const ex = catalog.get(e.exerciseId)
    if (!ex) continue
    const last = await lastPerformance(e.exerciseId)
    // weights from your last time if you logged any, otherwise the ones saved in the template
    const t = last?.some((s) => s.weightKg) ? { ...e.target, weightKg: undefined } : e.target
    exercises.push({ exerciseId: e.exerciseId, target: t, sets: initialSets(t, ex, last), group: e.group, myNote: e.myNote })
  }
  return { id: uid(), dayName: t.name, startedAt: Date.now(), exercises }
}

export function freeSession(): Session {
  return { id: uid(), dayName: 'Freies Training', startedAt: Date.now(), exercises: [] }
}

export function newExerciseEntry(ex: Exercise, restSec: number, last?: SetLog[]): SessionExercise {
  const target: PlanExercise = { exerciseId: ex.id, sets: 3, repMin: 8, repMax: 12, restSec, seconds: ex.load === 'time' ? 30 : undefined }
  return { exerciseId: ex.id, target, sets: initialSets(target, ex, last) }
}

/**
 * Save the session, apply progression to the plan and move to the next day.
 * Returns human readable progress notes for the summary screen.
 */
export async function completeSession(session: Session, feedback: Feedback, catalog: Map<string, Exercise>): Promise<ProgressNote[]> {
  const finished: Session = { ...session, endedAt: Date.now(), feedback }
  const notes: ProgressNote[] = []
  const before = await db.sessions.toArray()
  for (const r of newRecords(finished, before)) {
    const ex = catalog.get(r.exerciseId)
    // weighted pull-ups etc.: "8 Wdh. mit +10 kg" instead of a 1RM of the vest
    const message = ex?.load === 'bodyweight' && r.set ? `${r.set.reps} Wdh. mit +${r.set.weight} kg` : r.text
    notes.push({ exerciseId: r.exerciseId, title: `Neuer Rekord: ${ex?.title ?? ''}`, message })
  }
  await db.transaction('rw', [db.sessions, db.plans, db.profile], async () => {
    await db.sessions.put(finished)
    if (!session.planId || !session.dayId) return
    const plan = await db.plans.get(session.planId)
    if (!plan) return
    const day = plan.days.find((d) => d.id === session.dayId)
    if (day && !session.deload) {
      day.exercises = day.exercises.map((pe) => {
        const logged = session.exercises.find((e) => e.exerciseId === pe.exerciseId)
        const ex = catalog.get(pe.exerciseId)
        if (!logged || !ex) return pe
        let res = progressExercise(pe, ex, logged.sets, feedback)
        // stuck for four sessions in a row: step back 10 % and build up again (a small reset)
        if (ex.load === 'weight' && !res.swapTo && (res.next.weightKg ?? 0) <= (pe.weightKg ?? 0)) {
          const hist = before
            .filter((s) => s.endedAt && !s.deload)
            .sort((a, b) => a.startedAt - b.startedAt)
            .map((s) => s.exercises.find((x) => x.exerciseId === pe.exerciseId)?.sets ?? [])
            .filter((sets) => sets.some((x) => x.done))
            .slice(-3)
          const w = res.next.weightKg ?? pe.weightKg ?? 0
          if (w >= 10 && isPlateau([...hist, logged.sets])) {
            const back = Math.round((w * 0.9) / 2.5) * 2.5
            res = { next: { ...res.next, weightKg: back }, message: `Plateau erkannt: nächstes Mal ${back.toLocaleString('de-CH')} kg und neu aufbauen, so geht es meist bald weiter` }
          }
        }
        if (res.message) notes.push({ exerciseId: pe.exerciseId, title: ex.title, message: res.message })
        if (res.swapTo && catalog.get(res.swapTo)) {
          const nx = catalog.get(res.swapTo)!
          notes[notes.length - 1] = { exerciseId: nx.id, title: ex.title, message: `${res.message}: ${nx.title}` }
          return { ...res.next, exerciseId: nx.id }
        }
        return res.next
      })
    }
    const adv = advancePlan(plan)
    let updated = adv.plan
    if (adv.blockDone) {
      const profile = await db.profile.get('me')
      if (profile) {
        updated = nextBlock(updated, profile, catalog)
        notes.push({ exerciseId: '', title: 'Neuer Block', message: `Block ${updated.block} startet: neue Zusatzübungen, gleiche Grundübungen.` })
      }
    }
    await db.plans.put(updated)
  })
  return notes
}

// ---------- persisted state of the running workout ----------
interface WorkoutState {
  session: Session | null
  current: number
  restUntil: number | null
  restTotal: number
  start: (s: Session) => void
  setCurrent: (i: number) => void
  updateSet: (ei: number, si: number, patch: Partial<SetLog>) => void
  addSet: (ei: number) => void
  removeSet: (ei: number, si: number) => void
  addExercise: (e: SessionExercise) => void
  replaceExercise: (ei: number, e: SessionExercise) => void
  removeExercise: (ei: number) => void
  setNote: (ei: number, note: string) => void
  /** replace the exercise list (supersets) */
  setExercises: (list: SessionExercise[]) => void
  startRest: (sec: number) => void
  adjustRest: (deltaSec: number) => void
  stopRest: () => void
  discard: () => void
  /** put back an earlier state (undo) */
  restore: (s: Session, current: number) => void
}

export const useWorkout = create<WorkoutState>()(
  persist(
    (set) => ({
      session: null,
      current: 0,
      restUntil: null,
      restTotal: 0,
      start: (s) => set({ session: s, current: 0, restUntil: null }),
      setCurrent: (i) => set({ current: i }),
      updateSet: (ei, si, patch) =>
        set((st) => {
          if (!st.session) return st
          const exercises = st.session.exercises.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.map((s, j) => (j !== si ? s : { ...s, ...patch })) }))
          return { session: { ...st.session, exercises } }
        }),
      addSet: (ei) =>
        set((st) => {
          if (!st.session) return st
          const exercises = st.session.exercises.map((e, i) => {
            if (i !== ei) return e
            const last = e.sets[e.sets.length - 1]
            return { ...e, sets: [...e.sets, { ...(last ?? { reps: e.target.repMin }), done: false }] }
          })
          return { session: { ...st.session, exercises } }
        }),
      removeSet: (ei, si) =>
        set((st) => {
          if (!st.session) return st
          const exercises = st.session.exercises.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.filter((_, j) => j !== si) }))
          return { session: { ...st.session, exercises } }
        }),
      addExercise: (e) => set((st) => (st.session ? { session: { ...st.session, exercises: [...st.session.exercises, e] }, current: st.session.exercises.length } : st)),
      replaceExercise: (ei, e) => set((st) => (st.session ? { session: { ...st.session, exercises: st.session.exercises.map((x, i) => (i === ei ? e : x)) } } : st)),
      removeExercise: (ei) =>
        set((st) => (st.session ? { session: { ...st.session, exercises: st.session.exercises.filter((_, i) => i !== ei) }, current: Math.max(0, Math.min(st.current, st.session.exercises.length - 2)) } : st)),
      setNote: (ei, note) => set((st) => (st.session ? { session: { ...st.session, exercises: st.session.exercises.map((e, i) => (i === ei ? { ...e, myNote: note } : e)) } } : st)),
      setExercises: (list) => set((st) => (st.session ? { session: { ...st.session, exercises: list } } : st)),
      startRest: (sec) => set({ restUntil: Date.now() + sec * 1000, restTotal: sec }),
      adjustRest: (d) => set((st) => (st.restUntil ? { restUntil: st.restUntil + d * 1000, restTotal: Math.max(1, st.restTotal + d) } : st)),
      stopRest: () => set({ restUntil: null }),
      discard: () => set({ session: null, current: 0, restUntil: null }),
      restore: (s, current) => set({ session: s, current }),
    }),
    { name: 'forge-active-workout' },
  ),
)
