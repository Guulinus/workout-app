import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeftRight, BookmarkPlus, CalendarDays, PersonStanding, Dumbbell, History, Info, Link2, ListPlus, PenLine, Play, Plus, RefreshCw, Settings2, ShieldCheck, Timer, Trash2, Zap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useActivePlan, useCatalog, useProfile, useSetting } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { db, getSettings, saveSettings } from '@/db/db'
import type { Exercise, Plan, PlanExercise, Profile, Session, WorkoutTemplate } from '@/lib/types'
import { VOLUME_DE, basisChanges, bestLifts, candidates, generatePlan, isDeloadWeek, nextBlock, PLAN_VERSION, volumeRange, weeklyVolume, type VolumeGroup } from '@/features/plan/generator'
import { oneRepMax } from '@/features/plan/progression'
import { ExerciseImage } from '@/features/exercises/ExerciseImage'
import { ExerciseRow, LibraryScreen } from '@/features/exercises/LibraryScreen'
import { GOALS } from '@/features/onboarding/Onboarding'
import { formatDuration } from '@/lib/device'
import { haptic } from '@/lib/haptics'
import { ReminderSection } from './ReminderSection'
import { toast, undoable } from '@/ui/feedback'
import { groupOf, templateFrom } from '@/features/workout/supersets'
import { useProgressive } from '@/ui/progressive'
import { Button, Empty, Row, Screen, Section, Segmented, Sheet, Stepper } from '@/ui'

export function targetLabel(t: PlanExercise, ex?: Exercise): string {
  if (ex?.load === 'time') return `${t.sets} × ${t.seconds ?? 30} Sek.`
  const reps = t.repMin === t.repMax ? `${t.repMin}` : `${t.repMin}–${t.repMax}`
  const kg = t.weightKg ? (ex?.load === 'bodyweight' ? ` + ${t.weightKg} kg` : ` @ ${t.weightKg} kg`) : ''
  return `${t.sets} × ${reps}${kg}`
}

async function savePlan(plan: Plan) {
  await db.plans.put(plan)
}

/** A new plan for your current settings. Weights come from what you actually lifted. */
export async function rebuildPlan(profile: Profile, catalog: Map<string, Exercise>) {
  const history = bestLifts(await db.sessions.toArray())
  const fresh = generatePlan(profile, catalog, { history })
  await db.transaction('rw', db.plans, async () => {
    await db.plans.where('active').equals(1).modify({ active: 0 })
    await db.plans.put(fresh)
  })
  return fresh
}

/** Shown when goal, days, time or equipment changed since the plan was made. */
function PlanFitBanner() {
  const plan = useActivePlan()
  const profile = useProfile()
  const catalog = useCatalog()
  const [busy, setBusy] = useState(false)
  if (!plan || !profile || !catalog) return null
  const changed = basisChanges(plan, profile)
  // plans from before the smarter generator: offer the upgrade once
  const old = (plan.basis?.v ?? 1) < PLAN_VERSION
  if (!changed.length && !old) return null
  return (
    <section className="mx-4 mt-3 rounded-[18px] bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))] p-4">
      <div className="text-[15px] font-semibold">{changed.length ? 'Dein Plan passt nicht mehr ganz' : 'Neu: genauere Pläne'}</div>
      <p className="mt-0.5 text-[14px] text-[color:var(--ink-2)]">
        {changed.length
          ? `Geändert: ${changed.join(', ')}. Ein neuer Plan übernimmt deine Gewichte aus den letzten Trainings.`
          : 'Übungen passen jetzt besser zu dir und zueinander: pro Training möglichst ein Setup (z. B. alles mit der Langhantel), keine schweren Kreuzheben direkt nach Kniebeugen, Sätze gleichmässig auf alle Muskeln und Gewichte aus deinem Verlauf. Dein Verlauf und deine Rekorde bleiben.'}
      </p>
      <Button className="mt-3 w-full" size="md" icon={RefreshCw} disabled={busy} onClick={async () => { setBusy(true); await rebuildPlan(profile, catalog); haptic('medium'); toast('Plan angepasst'); setBusy(false) }}>
        Plan jetzt anpassen
      </Button>
    </section>
  )
}

/** Hard sets per muscle group in a normal week of the plan, against the range for your goal. */
function WeekVolume({ plan }: { plan: Plan }) {
  const profile = useProfile()
  if (!profile) return null
  const v = weeklyVolume(plan)
  const { min, max } = volumeRange(profile.goal, profile.experience)
  const shown = (Object.keys(VOLUME_DE) as VolumeGroup[]).filter((g) => v[g] > 0)
  return (
    <Section title="Sätze pro Woche" footer={`Für dein Ziel sind ${min} bis ${max} Sätze pro grosser Muskelgruppe ideal. Der Plan gleicht das beim Erstellen automatisch aus.`}>
      <div className="flex flex-wrap gap-1.5 p-3">
        {shown.map((g) => {
          const big = !['arms', 'core', 'calves'].includes(g)
          const ok = !big || (v[g] >= min && v[g] <= max)
          return (
            <span key={g} className="num rounded-full px-3 py-1 text-[13px] font-semibold" style={{ background: ok ? 'color-mix(in srgb, var(--color-sage) 16%, transparent)' : 'color-mix(in srgb, var(--color-warn, #d97706) 16%, transparent)', color: ok ? 'var(--color-sage)' : 'var(--color-warn, #d97706)' }}>
              {VOLUME_DE[g]} {v[g]}
            </span>
          )
        })}
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------------------
export function TrainingScreen() {
  const plan = useActivePlan()
  const catalog = useCatalog()
  const push = useNav((s) => s.push)
  const openWorkout = useNav((s) => s.openWorkout)

  return (
    <Screen title="Training" right={<button aria-label="Plan anpassen" onClick={() => push({ name: 'planSettings' })} className="press p-2 text-[color:var(--accent)]"><Settings2 size={22} /></button>}>
      <PlanFitBanner />
      {plan ? (
        <>
          <div className="mx-5 mt-1 text-[15px] text-[color:var(--ink-2)]">
            Block {plan.block}, Woche {Math.min(plan.week, plan.blockLength)} von {plan.blockLength}
            {isDeloadWeek(plan) && ': Erholungswoche mit weniger Volumen'}
          </div>
          <div className="mx-4 mt-3 flex gap-1">
            {Array.from({ length: plan.blockLength }, (_, i) => (
              <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < plan.week - 1 ? 'var(--accent)' : i === plan.week - 1 ? 'color-mix(in srgb, var(--accent) 45%, transparent)' : 'var(--fill)' }} />
            ))}
          </div>
          <Section title="Dein Plan">
            {plan.days.map((d, i) => (
              <Row
                key={d.id}
                leading={<span className={`num grid h-9 w-9 shrink-0 place-items-center rounded-full text-[15px] font-bold ${i === plan.nextDay ? 'bg-[var(--accent)] text-white' : 'bg-[var(--fill)]'}`}>{String.fromCharCode(65 + i)}</span>}
                title={d.name}
                subtitle={i === plan.nextDay ? `Als Nächstes: ${d.exercises.length} Übungen` : `${d.focus}, ${d.exercises.length} Übungen`}
                chevron
                onClick={() => push({ name: 'planDay', dayId: d.id })}
              />
            ))}
          </Section>
          <div className="mx-4 mt-4">
            <Button className="w-full" icon={Play} onClick={() => openWorkout({ dayId: plan.days[plan.nextDay].id })}>
              {plan.days[plan.nextDay].name} starten
            </Button>
          </div>
          <WeekVolume plan={plan} />
        </>
      ) : (
        <Empty icon={CalendarDays} title="Noch kein Plan" text="Erstelle einen Plan in den Plan-Einstellungen." action={<Button size="md" onClick={() => push({ name: 'planSettings' })}>Plan erstellen</Button>} />
      )}
      <button onClick={() => openWorkout({ free: true })} className="press mx-auto mt-3 flex items-center gap-1.5 px-3 py-1.5 text-[15px] font-medium text-[color:var(--accent)]">
        <Zap size={16} /> Freies Training starten
      </button>
      <TemplatesSection />
      <h2 className="mx-8 mb-1.5 mt-5 text-[13px] font-medium text-[color:var(--ink-2)]">Mehr</h2>
      <div className="mx-4 grid grid-cols-2 gap-2.5">
        {([
          [PersonStanding, 'Skills', 'Handstand, Muscle-up …', 'var(--accent)', () => push({ name: 'skills' })],
          [Dumbbell, 'Übungen', catalog ? `${catalog.size} mit Anleitung` : 'Bibliothek', 'var(--color-ember)', () => push({ name: 'library' })],
          [History, 'Verlauf', 'Alle Trainings', 'var(--color-plum)', () => push({ name: 'history' })],
          [Timer, 'Timer und Rechner', 'HIIT, 1RM, Scheiben', 'var(--color-sky)', () => push({ name: 'timer' })],
        ] as const).map(([Icon, title, sub, color, go]) => (
          <button key={title} onClick={() => { haptic(); go() }} className="press flex flex-col items-start gap-3 rounded-[18px] bg-[var(--surface)] p-4 text-left shadow-[var(--shadow-soft)]">
            <span className="grid h-10 w-10 place-items-center rounded-[12px]" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}><Icon size={21} className={Icon === PersonStanding ? 'rotate-180' : ''} /></span>
            <span>
              <span className="block text-[16px] font-semibold">{title}</span>
              <span className="block text-[13px] text-[color:var(--ink-3)]">{sub}</span>
            </span>
          </button>
        ))}
      </div>
    </Screen>
  )
}

/** Your saved workouts: one tap starts one. */
function TemplatesSection() {
  const templates = useSetting((s) => s.templates)
  const openWorkout = useNav((s) => s.openWorkout)
  if (!templates?.length) return null
  const remove = async (t: WorkoutTemplate) => {
    const before = (await getSettings()).templates ?? []
    await saveSettings({ templates: before.filter((x) => x.id !== t.id) })
    undoable(`Vorlage „${t.name}“ gelöscht`, async () => {
      const now = (await getSettings()).templates ?? []
      await saveSettings({ templates: now.some((x) => x.id === t.id) ? now : [...now, t].sort((a, b) => a.created - b.created) })
    })
  }
  return (
    <Section title="Meine Vorlagen">
      {templates.map((t) => {
        const supersets = new Set(t.exercises.map((e) => e.group).filter(Boolean)).size
        return (
          <Row
            key={t.id}
            leading={<span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--color-sky)_16%,transparent)] text-[color:var(--color-sky)]"><Play size={16} fill="currentColor" /></span>}
            title={t.name}
            subtitle={`${t.exercises.length} Übungen${supersets ? `, ${supersets} ${supersets === 1 ? 'Supersatz' : 'Supersätze'}` : ''}`}
            onClick={() => { haptic(); openWorkout({ template: t.id }) }}
            right={<span role="button" tabIndex={0} aria-label={`Vorlage ${t.name} löschen`} onClick={(e) => { e.stopPropagation(); void remove(t) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); void remove(t) } }} className="press -my-2 grid h-10 w-10 place-items-center text-[color:var(--ink-3)]"><Trash2 size={18} /></span>}
          />
        )
      })}
    </Section>
  )
}

async function saveAsTemplate(s: Session) {
  const st = await getSettings()
  const t = templateFrom(s, s.dayName)
  await saveSettings({ templates: [...(st.templates ?? []), t] })
  haptic('medium')
  toast(`Vorlage „${t.name}“ gespeichert. Du findest sie unter Training.`)
}

// ---------------------------------------------------------------------------
export function PlanDayScreen({ dayId }: { dayId: string }) {
  const plan = useActivePlan()
  const profile = useProfile()
  const catalog = useCatalog()
  const push = useNav((s) => s.push)
  const openWorkout = useNav((s) => s.openWorkout)
  const [edit, setEdit] = useState<number | null>(null)
  const [swap, setSwap] = useState<number | null>(null)
  const day = plan?.days.find((d) => d.id === dayId)
  if (!plan || !day) return <Screen title="Training" back>{null}</Screen>

  const update = (fn: (list: PlanExercise[]) => PlanExercise[]) => {
    const days = plan.days.map((d) => (d.id === dayId ? { ...d, exercises: fn(d.exercises) } : d))
    return savePlan({ ...plan, days })
  }
  const editing = edit !== null ? day.exercises[edit] : undefined
  const editingEx = editing ? catalog?.get(editing.exerciseId) : undefined
  const swapping = swap !== null ? day.exercises[swap] : undefined
  const alternatives = swapping && profile && catalog && swapping.pattern ? candidates(swapping.pattern, profile, catalog).filter((e) => e.id !== swapping.exerciseId) : []

  return (
    <Screen title={day.name} back="Training">
      <p className="-mt-1 px-5 text-[15px] text-[color:var(--ink-2)]">{day.focus}</p>
      <Section footer="Tippe eine Übung an, um sie zu tauschen oder Sätze anzupassen.">
        {day.exercises.map((pe, i) => {
          const ex = catalog?.get(pe.exerciseId)
          return ex ? <ExerciseRow key={pe.exerciseId + i} ex={ex} onClick={() => setEdit(i)} subtitle={<span className="num font-medium text-[color:var(--accent)]">{targetLabel(pe, ex)}</span>} /> : null
        })}
        <Row icon={Plus} iconColor="var(--color-sage)" title="Übung hinzufügen" onClick={() => push({ name: 'library', pick: { dayId, index: day.exercises.length } })} />
      </Section>
      <div className="mx-4 mt-4">
        <Button className="w-full" icon={Play} onClick={() => openWorkout({ dayId })}>Dieses Training starten</Button>
      </div>

      <Sheet open={!!editing} onClose={() => setEdit(null)} title={editingEx?.title}>
        {editing && editingEx && edit !== null && (
          <>
            <div className="mx-4 mt-2 flex items-center gap-3">
              <ExerciseImage ex={editingEx} animate className="h-24 w-36 shrink-0" />
              <div className="text-[15px] text-[color:var(--ink-2)]">{targetLabel(editing, editingEx)}<br />Pause {formatDuration(editing.restSec)}</div>
            </div>
            <Section>
              <div className="flex items-center justify-between px-4 py-2.5"><span>Sätze</span><Stepper value={editing.sets} min={1} max={10} onChange={(v) => update((l) => l.map((x, j) => (j === edit ? { ...x, sets: v } : x)))} /></div>
              {editingEx.load === 'time' ? (
                <div className="flex items-center justify-between px-4 py-2.5"><span>Sekunden</span><Stepper value={editing.seconds ?? 30} step={5} min={5} max={300} onChange={(v) => update((l) => l.map((x, j) => (j === edit ? { ...x, seconds: v } : x)))} /></div>
              ) : (
                <>
                  <div className="flex items-center justify-between px-4 py-2.5"><span>Wdh. min.</span><Stepper value={editing.repMin} min={1} max={editing.repMax} onChange={(v) => update((l) => l.map((x, j) => (j === edit ? { ...x, repMin: v } : x)))} /></div>
                  <div className="flex items-center justify-between px-4 py-2.5"><span>Wdh. max.</span><Stepper value={editing.repMax} min={editing.repMin} max={50} onChange={(v) => update((l) => l.map((x, j) => (j === edit ? { ...x, repMax: v } : x)))} /></div>
                </>
              )}
              {editingEx.load === 'weight' && (
                <div className="flex items-center justify-between px-4 py-2.5"><span>Gewicht</span><Stepper value={editing.weightKg ?? 0} step={0.5} max={500} format={(v) => `${v} kg`} onChange={(v) => update((l) => l.map((x, j) => (j === edit ? { ...x, weightKg: v } : x)))} /></div>
              )}
              <div className="flex items-center justify-between px-4 py-2.5"><span>Pause</span><Stepper value={editing.restSec} step={15} min={15} max={600} format={formatDuration} onChange={(v) => update((l) => l.map((x, j) => (j === edit ? { ...x, restSec: v } : x)))} /></div>
            </Section>
            <Section>
              <Row icon={Info} iconColor="var(--color-sky)" title="Anleitung ansehen" chevron onClick={() => { setEdit(null); push({ name: 'exercise', id: editingEx.id }) }} />
              {editing.pattern && <Row icon={ArrowLeftRight} iconColor="var(--color-plum)" title="Übung tauschen" chevron onClick={() => { setSwap(edit); setEdit(null) }} />}
              <Row icon={Trash2} iconColor="var(--color-danger)" title="Aus dem Training entfernen" destructive onClick={() => { void update((l) => l.filter((_, j) => j !== edit)); setEdit(null) }} />
            </Section>
          </>
        )}
      </Sheet>

      <Sheet open={!!swapping} onClose={() => setSwap(null)} title="Ähnliche Übungen">
        <p className="mx-6 mb-2 text-center text-[14px] text-[color:var(--ink-2)]">Gleiche Bewegung, passend zu deinem Equipment.</p>
        {alternatives.length ? (
          <div className="mx-4 overflow-hidden rounded-[14px] bg-[var(--surface)]">
            {alternatives.map((ex) => (
              <ExerciseRow key={ex.id} ex={ex} onClick={() => { void update((l) => l.map((x, j) => (j === swap ? { ...x, exerciseId: ex.id, weightKg: undefined } : x))); setSwap(null) }} />
            ))}
          </div>
        ) : (
          <p className="mx-8 py-6 text-center text-[color:var(--ink-2)]">Keine Alternative mit deinem Equipment gefunden.</p>
        )}
      </Sheet>
    </Screen>
  )
}

/** Library in "pick" mode: adds the chosen exercise to a plan day. */
export function PickExerciseScreen({ dayId }: { dayId: string }) {
  const plan = useActivePlan()
  const pop = useNav((s) => s.pop)
  return (
    <LibraryScreen
      title="Übung hinzufügen"
      back
      onPick={async (ex) => {
        if (!plan) return
        const pe: PlanExercise = { exerciseId: ex.id, sets: 3, repMin: 8, repMax: 12, restSec: 75, pattern: ex.pattern, seconds: ex.load === 'time' ? 30 : undefined }
        await savePlan({ ...plan, days: plan.days.map((d) => (d.id === dayId ? { ...d, exercises: [...d.exercises, pe] } : d)) })
        pop()
      }}
    />
  )
}

// ---------------------------------------------------------------------------
export function PlanSettingsScreen() {
  const profile = useProfile()
  const plan = useActivePlan()
  const catalog = useCatalog()
  const pop = useNav((s) => s.pop)
  const [confirm, setConfirm] = useState(false)
  if (!profile) return <Screen title="Plan" back>{null}</Screen>
  const up = (patch: Partial<typeof profile>) => db.profile.put({ ...profile, ...patch })

  const regenerate = async () => {
    if (!catalog) return
    await rebuildPlan(profile, catalog)
    setConfirm(false)
    pop()
  }
  const newBlock = async () => {
    if (!catalog || !plan) return
    await savePlan(nextBlock(plan, profile, catalog, bestLifts(await db.sessions.toArray())))
    pop()
  }

  return (
    <Screen title="Plan anpassen" back="Training">
      <PlanFitBanner />
      <Section title="Ziel">
        {GOALS.map((g) => (
          <Row key={g.value} icon={g.icon} iconColor={g.color} title={g.label} onClick={() => up({ goal: g.value })} right={profile.goal === g.value ? <span className="text-[color:var(--accent)]">✓</span> : undefined} />
        ))}
      </Section>
      <Section title="Tage pro Woche">
        <div className="p-3">
          <Segmented value={profile.daysPerWeek} onChange={(v) => up({ daysPerWeek: v })} options={[2, 3, 4, 5, 6].map((d) => ({ value: d, label: String(d) }))} />
        </div>
      </Section>
      <Section title="Minuten pro Training">
        <div className="p-3">
          <Segmented value={profile.minutesPerSession} onChange={(v) => up({ minutesPerSession: v })} options={[30, 45, 60, 75, 90].map((d) => ({ value: d, label: String(d) }))} />
        </div>
      </Section>
      <Section footer="Neu erstellen übernimmt deine Gewichte aus den letzten Trainings.">
        <Row icon={RefreshCw} iconColor="var(--accent)" title="Plan neu erstellen" onClick={() => setConfirm(true)} />
        {plan && <Row icon={ListPlus} iconColor="var(--color-plum)" title="Nächsten Block jetzt starten" subtitle="Neue Zusatzübungen, Grundübungen bleiben" onClick={newBlock} />}
      </Section>
      <ReminderSection />
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Plan neu erstellen?">
        <p className="mx-6 mt-2 text-center text-[15px] text-[color:var(--ink-2)]">Dein aktueller Plan wird ersetzt. Dein Verlauf bleibt erhalten, und vorgeschlagene Gewichte richten sich weiter nach deinen letzten Trainings.</p>
        <div className="mx-4 mt-5 space-y-2">
          <Button className="w-full" onClick={regenerate}>Neu erstellen</Button>
          <Button className="w-full" variant="plain" onClick={() => setConfirm(false)}>Abbrechen</Button>
        </div>
      </Sheet>
    </Screen>
  )
}

// ---------------------------------------------------------------------------
export function HistoryScreen() {
  const push = useNav((s) => s.push)
  const sessions = useLiveQuery(() => db.sessions.orderBy('startedAt').reverse().toArray(), [])
  const groups = useMemo(() => {
    const m = new Map<string, typeof sessions>()
    for (const s of sessions ?? []) {
      const k = new Date(s.startedAt).toLocaleDateString('de-CH', { month: 'long', year: 'numeric' })
      m.set(k, [...(m.get(k) ?? []), s])
    }
    return [...m.entries()]
  }, [sessions])
  // months, each with its sessions; only the first months are drawn until you scroll
  const { shown, more } = useProgressive(groups, 4, 6)
  return (
    <Screen title="Verlauf" back="Training">
      {sessions && sessions.length === 0 && <Empty icon={History} title="Noch keine Trainings" text="Nach deinem ersten Training siehst du hier jede Einheit mit Sätzen und Gewichten." />}
      {shown.map(([month, list]) => (
        <Section key={month} title={month}>
          {list!.map((s) => {
            const vol = s.exercises.reduce((a, e) => a + e.sets.filter((x) => x.done).reduce((b, x) => b + x.reps * (x.weightKg ?? 0), 0), 0)
            const min = s.endedAt ? Math.round((s.endedAt - s.startedAt) / 60000) : 0
            return (
              <Row
                key={s.id}
                title={s.dayName}
                subtitle={`${new Date(s.startedAt).toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'short' })}, ${min} Min.${vol ? `, ${Math.round(vol)} kg bewegt` : ''}`}
                chevron
                onClick={() => push({ name: 'session', id: s.id })}
              />
            )
          })}
        </Section>
      ))}
      {more}
    </Screen>
  )
}

function ProofImage({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url ? <img src={url} alt="Beweisbild mit erkanntem Skelett" className="h-28 w-auto shrink-0 rounded-[10px] object-cover" /> : null
}

export function SessionScreen({ id }: { id: string }) {
  const s = useLiveQuery(() => db.sessions.get(id), [id])
  const proofs = useLiveQuery(() => db.proofs.where('sessionId').equals(id).toArray(), [id])
  const catalog = useCatalog()
  const pop = useNav((st) => st.pop)
  if (!s) return <Screen title="Training" back>{null}</Screen>
  const byId = new Map((proofs ?? []).map((p) => [p.id, p]))
  return (
    <Screen title={s.dayName} back="Verlauf">
      <p className="-mt-1 px-5 text-[15px] text-[color:var(--ink-2)]">{new Date(s.startedAt).toLocaleString('de-CH', { dateStyle: 'full', timeStyle: 'short' })}</p>
      {s.exercises.map((e, i) => {
        const ex = catalog?.get(e.exerciseId)
        const done = e.sets.filter((x) => x.done)
        if (!done.length) return null
        return (
          <Section key={i} title={<span className="inline-flex items-center gap-1.5">{ex?.title ?? e.exerciseId}{groupOf(s.exercises, i).length > 1 && <Link2 size={13} aria-label="Supersatz" />}</span>} footer={e.myNote ? <span className="inline-flex items-center gap-1.5"><PenLine size={13} /> {e.myNote}</span> : undefined}>
            {done.map((x, j) => {
              const proof = x.proofId ? byId.get(x.proofId) : undefined
              return (
                <div key={j}>
                  <Row
                    title={`Satz ${j + 1}`}
                    subtitle={x.camera ? <span className="inline-flex items-center gap-1 text-[color:var(--color-sage)]"><ShieldCheck size={14} /> Mit Kamera bestätigt{x.formScore ? `, Form ${x.formScore}%` : ''}</span> : undefined}
                    value={<span className="num">{x.seconds ? `${x.seconds} Sek.` : x.weightKg ? `${x.reps} × ${x.weightKg} kg` : `${x.reps} Wdh.`}</span>}
                  />
                  {proof && proof.images.length > 0 && (
                    <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-[color:var(--line)] px-4 pb-3">
                      {proof.images.map((b, k) => <ProofImage key={k} blob={b} />)}
                    </div>
                  )}
                </div>
              )
            })}
          </Section>
        )
      })}
      {s.note && <Section title="Notiz"><p className="px-4 py-3">{s.note}</p></Section>}
      <Section>
        <Row icon={BookmarkPlus} iconColor="var(--color-sky)" title="Als Vorlage speichern" onClick={() => void saveAsTemplate(s)} />
        <Row icon={Trash2} iconColor="var(--color-danger)" title="Training löschen" destructive onClick={async () => {
          const proofs = await db.proofs.where('sessionId').equals(id).toArray()
          await db.proofs.where('sessionId').equals(id).delete()
          await db.sessions.delete(id)
          pop()
          undoable('Training gelöscht', async () => { await db.sessions.put(s); await db.proofs.bulkPut(proofs) })
        }} />
      </Section>
    </Screen>
  )
}

// ---------------------------------------------------------------------------
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
export function platesFor(total: number, bar: number): number[] {
  let side = Math.max(0, (total - bar) / 2)
  const out: number[] = []
  for (const p of PLATES) {
    while (side >= p - 1e-9) {
      out.push(p)
      side = Math.round((side - p) * 100) / 100
    }
  }
  return out
}

export function ToolsScreen() {
  const [w, setW] = useState(60)
  const [r, setR] = useState(5)
  const [total, setTotal] = useState(80)
  const [bar, setBar] = useState(20)
  const orm = oneRepMax(w, r)
  const plates = platesFor(total, bar)
  return (
    <Screen title="Rechner" back="Training">
      <Section title="Maximalkraft (1RM)" footer="Geschätzt nach der Epley-Formel. Am genauesten bei 2 bis 10 Wiederholungen.">
        <div className="flex items-center justify-between px-4 py-2.5"><span>Gewicht</span><Stepper value={w} step={2.5} max={500} format={(v) => `${v} kg`} onChange={setW} /></div>
        <div className="flex items-center justify-between px-4 py-2.5"><span>Wiederholungen</span><Stepper value={r} min={1} max={20} onChange={setR} /></div>
        <div className="px-4 py-4 text-center">
          <div className="num text-[44px] font-bold leading-none">{orm} kg</div>
          <div className="mt-2 grid grid-cols-4 gap-2 text-[13px] text-[color:var(--ink-2)]">
            {[90, 80, 70, 60].map((p) => (
              <div key={p} className="rounded-[10px] bg-[var(--fill)] py-1.5"><div className="num text-[16px] font-semibold text-[color:var(--ink)]">{Math.round(orm * p) / 100}</div>{p}%</div>
            ))}
          </div>
        </div>
      </Section>
      <Section title="Hantelscheiben" footer="Scheiben pro Seite.">
        <div className="flex items-center justify-between px-4 py-2.5"><span>Zielgewicht</span><Stepper value={total} step={2.5} min={bar} max={400} format={(v) => `${v} kg`} onChange={setTotal} /></div>
        <div className="flex items-center justify-between px-4 py-2.5"><span>Stange</span><Stepper value={bar} step={5} min={5} max={25} format={(v) => `${v} kg`} onChange={setBar} /></div>
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-1.5 px-4 py-4">
          {plates.length ? plates.map((p, i) => (
            <span key={i} className="num grid place-items-center rounded-[6px] bg-[var(--ink)] font-bold text-[color:var(--bg)]" style={{ height: 28 + p * 1.6, width: 30, fontSize: 12 }}>{p}</span>
          )) : <span className="text-[color:var(--ink-2)]">Nur die Stange</span>}
        </div>
      </Section>
    </Screen>
  )
}
