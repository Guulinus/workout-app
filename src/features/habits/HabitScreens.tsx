import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronRight, Flame, Plus, Repeat, Sparkles, Trash2, Zap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSetting, useSettings } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { db, saveSettings } from '@/db/db'
import { useDayTotals, useTargets } from '@/features/nutrition/NutritionScreens'
import { haptic } from '@/lib/haptics'
import { todayKey, uid } from '@/lib/id'
import type { Settings } from '@/lib/types'
import { Button, Chip, Empty, Rings, Screen, Section, Sheet, TextField, cx } from '@/ui'
import { toast, undoable } from '@/ui/feedback'
import { AUTO_DE, EMOJIS, PRESETS, WEEKDAYS, addDays, bestStreak, dayProgress, isDone, isDue, perfectDays, rate, setDone, streak, type AutoKind, type Habit } from './habits'

const fresh = async () => (await db.settings.get('app')) as Settings | undefined

// writes run one after another: two quick taps must not read the same old log
let queue: Promise<unknown> = Promise.resolve()
const serial = <T,>(job: () => Promise<T>): Promise<T> => {
  const run = queue.then(job, job)
  queue = run.catch(() => undefined)
  return run
}

/** Tick or untick a habit for a day. */
const toggle = (h: Habit, date: string, habits: Habit[]) => serial(() => toggleNow(h, date, habits))

async function toggleNow(h: Habit, date: string, habits: Habit[]) {
  const cur = await fresh()
  const on = !isDone(h, date, cur?.habitLog)
  const log = setDone(cur?.habitLog, date, h.id, on)
  await saveSettings({ habitLog: log })
  haptic(on ? 'medium' : 'light')
  if (on) {
    const p = dayProgress(habits, log, date)
    if (p.due > 1 && p.done >= p.due) {
      haptic('heavy')
      toast('Alles erledigt für heute. Stark!')
    }
  }
}

// ---------------------------------------------------------------------------
// Habits that tick themselves
// ---------------------------------------------------------------------------
function useAutoState(date: string): Record<AutoKind, boolean> {
  const s = useSetting((x) => ({ waterGoalMl: x.waterGoalMl, postureDays: x.postureDays }))
  const targets = useTargets(date)
  const food = useDayTotals(date)
  const water = useLiveQuery(() => db.water.get(date), [date])
  const from = new Date(`${date}T00:00:00`).getTime()
  const trained = useLiveQuery(() => db.sessions.where('startedAt').between(from, from + 86400000).filter((x) => !!x.endedAt).count(), [from])
  return {
    workout: (trained ?? 0) > 0,
    protein: food.totals.protein >= targets.protein * 0.95,
    water: (water?.ml ?? 0) >= s.waterGoalMl,
    posture: !!s.postureDays?.includes(date),
    food: (food.entries?.length ?? 0) > 0,
  }
}

/** Mounted once in the app: writes automatic ticks into the log, so streaks see them later. */
export function HabitAutoSync() {
  const habits = useSetting((x) => x.habits)
  // only watch the data when there is something to tick
  return habits?.some((h) => h.auto) ? <AutoSync habits={habits} /> : null
}

function AutoSync({ habits }: { habits: Habit[] }) {
  const today = todayKey()
  const auto = useAutoState(today)
  const key = JSON.stringify(auto)
  useEffect(() => {
    void serial(async () => {
      const cur = await fresh()
      let log = cur?.habitLog
      let changed = false
      for (const h of cur?.habits ?? []) {
        if (h.auto && auto[h.auto] && isDue(h, today) && !isDone(h, today, log)) {
          log = setDone(log, today, h.id, true)
          changed = true
        }
      }
      if (changed) await saveSettings({ habitLog: log })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, habits, today])
  return null
}

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------
function CheckButton({ done, onClick, label }: { done: boolean; onClick: () => void; label: string }) {
  return (
    <button aria-label={done ? `${label}: erledigt, rückgängig machen` : `${label}: abhaken`} onClick={onClick} className="press relative grid h-9 w-9 shrink-0 place-items-center">
      <motion.span
        className="absolute inset-0 rounded-full border-[2.5px]"
        animate={{ borderColor: done ? 'var(--color-sage)' : 'var(--ink-3)', backgroundColor: done ? 'var(--color-sage)' : 'rgba(0,0,0,0)', transform: done ? ['scale(1)', 'scale(1.18)', 'scale(1)'] : 'scale(1)' }}
        transition={{ duration: 0.32 }}
      />
      <AnimatePresence>
        {done && (
          <motion.span key="c" className="relative text-white" initial={{ transform: 'translate3d(0px, 0px, 0) scale(0) rotate(-30deg)' }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)' }} exit={{ transform: 'translate3d(0px, 0px, 0) scale(0) rotate(0deg)' }} transition={{ type: 'spring', damping: 12, stiffness: 420 }}>
            <Check size={19} strokeWidth={3.2} />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  )
}

/** Last 7 days: filled = done, ring = due but missed, faint = not due. */
function WeekDots({ h, log, today }: { h: Habit; log?: Record<string, string[]>; today: string }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((d) => {
        const due = isDue(h, d)
        const done = isDone(h, d, log)
        return <span key={d} className={cx('h-[7px] w-[7px] rounded-full', done ? 'bg-[var(--color-sage)]' : due && d !== today ? 'bg-[color-mix(in_srgb,var(--color-ember)_45%,transparent)]' : 'bg-[var(--fill)]')} />
      })}
    </span>
  )
}

function HabitRow({ h, habits, log, today, onEdit, dim }: { h: Habit; habits: Habit[]; log?: Record<string, string[]>; today: string; onEdit: () => void; dim?: boolean }) {
  const st = streak(h, log, today)
  const done = isDone(h, today, log)
  return (
    <div className={cx('flex items-center gap-3 border-b border-[color:var(--line)] px-4 py-3 last:border-b-0', dim && 'opacity-55')}>
      <button onClick={onEdit} className="press flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] bg-[var(--fill)] text-[24px]">{h.emoji}</span>
        <span className="min-w-0 flex-1">
          <span className={cx('block truncate text-[17px]', done && 'text-[color:var(--ink-2)]')}>{h.title}</span>
          <span className="mt-1 flex items-center gap-2 text-[13px] text-[color:var(--ink-3)]">
            <WeekDots h={h} log={log} today={today} />
            {st > 0 && <span className="flex items-center gap-0.5 font-semibold text-[color:var(--color-ember)]"><Flame size={13} className="fill-current" />{st}</span>}
            {h.auto && <Zap size={12} className="text-[color:var(--accent)]" aria-label="hakt sich automatisch ab" />}
          </span>
        </span>
      </button>
      {!dim && <CheckButton done={done} label={h.title} onClick={() => void toggle(h, today, habits)} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Add / edit
// ---------------------------------------------------------------------------
function HabitSheet({ open, onClose, editing, habits }: { open: boolean; onClose: () => void; editing: Habit | null; habits: Habit[] }) {
  const [title, setTitle] = useState('')
  const [emoji, setEmoji] = useState('✅')
  const [days, setDays] = useState<number[]>([])
  useEffect(() => {
    if (!open) return
    setTitle(editing?.title ?? '')
    setEmoji(editing?.emoji ?? '✅')
    setDays(editing?.days ?? [])
  }, [open, editing])

  const add = (h: Omit<Habit, 'id' | 'created'>) =>
    serial(async () => {
      const cur = await fresh()
      await saveSettings({ habits: [...(cur?.habits ?? []), { ...h, id: uid(), created: todayKey() }] })
      haptic('medium')
    })
  const save = async () => {
    const t = title.trim()
    if (!t) return
    const cur = await fresh()
    const d = days.length === 7 || days.length === 0 ? undefined : [...days].sort()
    if (editing) await saveSettings({ habits: (cur?.habits ?? []).map((x) => (x.id === editing.id ? { ...x, title: t, emoji, days: d } : x)) })
    else await add({ title: t, emoji, days: d })
    onClose()
  }
  const remove = async () => {
    if (!editing) return
    const cur = await fresh()
    const before = cur?.habits ?? []
    await saveSettings({ habits: before.filter((x) => x.id !== editing.id) })
    onClose()
    undoable(`„${editing.title}“ gelöscht`, () => saveSettings({ habits: before }))
  }
  const suggestions = PRESETS.filter((p) => !habits.some((h) => h.title === p.title))

  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'Gewohnheit ändern' : 'Neue Gewohnheit'}>
      {!editing && suggestions.length > 0 && (
        <Section title="Vorschläge" footer="Mit ⚡ hakt sich die Gewohnheit selbst ab, wenn die App es sieht, z. B. nach dem Training.">
          <div className="flex flex-wrap gap-2 p-3">
            {suggestions.map((p) => (
              <button key={p.title} onClick={() => void add(p).then(() => toast(`${p.emoji} ${p.title} hinzugefügt`))} className="press flex items-center gap-1.5 rounded-full bg-[var(--fill)] px-3 py-2 text-[15px]">
                <span>{p.emoji}</span>{p.title}{p.auto && <Zap size={12} className="text-[color:var(--accent)]" />}
              </button>
            ))}
          </div>
        </Section>
      )}
      <Section title={editing ? undefined : 'Eigene'} footer={editing?.auto ? AUTO_DE[editing.auto] : undefined}>
        <div className="space-y-3 p-3">
          <TextField value={title} onChange={setTitle} placeholder="z. B. 20 Liegestütze am Morgen" />
          <div className="no-scrollbar -mx-3 flex gap-1.5 overflow-x-auto px-3">
            {EMOJIS.map((e) => (
              <button key={e} onClick={() => setEmoji(e)} aria-label={`Symbol ${e}`} className={cx('press grid h-10 w-10 shrink-0 place-items-center rounded-[11px] text-[21px]', emoji === e ? 'bg-[color-mix(in_srgb,var(--accent)_22%,transparent)] ring-2 ring-[var(--accent)]' : 'bg-[var(--fill)]')}>{e}</button>
            ))}
          </div>
          <div>
            <div className="mb-1.5 text-[13px] text-[color:var(--ink-3)]">An welchen Tagen?</div>
            <div className="flex flex-wrap gap-1.5">
              <Chip active={days.length === 0 || days.length === 7} onClick={() => setDays([])}>Jeden Tag</Chip>
              {WEEKDAYS.map((d, i) => (
                <Chip key={d} active={days.includes(i)} onClick={() => setDays((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]))}>{d}</Chip>
              ))}
            </div>
          </div>
          <Button className="w-full" disabled={!title.trim()} onClick={save}>{editing ? 'Sichern' : 'Hinzufügen'}</Button>
          {editing && <Button variant="danger" className="w-full" icon={Trash2} onClick={remove}>Löschen</Button>}
        </div>
      </Section>
    </Sheet>
  )
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------
export function HabitsScreen() {
  const s = useSettings()
  const habits = useMemo(() => s.habits ?? [], [s.habits])
  const log = s.habitLog
  const today = todayKey()
  const [sheet, setSheet] = useState<{ editing: Habit | null } | null>(null)
  const due = habits.filter((h) => isDue(h, today))
  const other = habits.filter((h) => !isDue(h, today))
  const p = dayProgress(habits, log, today)
  const best = bestStreak(habits, log, today)
  const perfect = perfectDays(habits, log)
  const month = habits.length ? Math.round((habits.reduce((a, h) => a + rate(h, log, today), 0) / habits.length) * 100) : 0

  return (
    <Screen title="Gewohnheiten" back right={<button onClick={() => setSheet({ editing: null })} aria-label="Gewohnheit hinzufügen" className="press grid h-9 w-9 place-items-center rounded-full bg-[var(--fill)] text-[color:var(--accent)]"><Plus size={21} /></button>}>
      {!habits.length ? (
        <Empty icon={Repeat} title="Kleine Dinge, jeden Tag" text="Wähle ein paar Gewohnheiten. Jeden Tag abhaken baut eine Serie auf. Training, Protein und Wasser haken sich selbst ab." action={<Button icon={Plus} onClick={() => setSheet({ editing: null })}>Gewohnheiten wählen</Button>} />
      ) : (
        <>
          <section className="mx-4 mt-2 flex items-center gap-5 rounded-[22px] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)]">
            <div className="relative grid place-items-center">
              <Rings rings={[{ value: p.due ? p.done / p.due : 0, color: 'var(--color-sage)', label: 'Heute' }]} size={104} stroke={12} />
              <span className="num absolute text-[24px] font-bold">{p.done}/{p.due}</span>
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div><div className="num text-[22px] font-bold leading-none">{best} <span className="text-[14px] font-semibold text-[color:var(--ink-3)]">Tage</span></div><div className="text-[13px] text-[color:var(--ink-3)]">längste aktuelle Serie</div></div>
              <div><div className="num text-[22px] font-bold leading-none">{month} %</div><div className="text-[13px] text-[color:var(--ink-3)]">geschafft in 30 Tagen, {perfect} perfekte Tage</div></div>
            </div>
          </section>
          {due.length > 0 && (
            <Section title="Heute">
              {due.map((h) => <HabitRow key={h.id} h={h} habits={habits} log={log} today={today} onEdit={() => setSheet({ editing: h })} />)}
            </Section>
          )}
          {other.length > 0 && (
            <Section title="Heute frei">
              {other.map((h) => <HabitRow key={h.id} h={h} habits={habits} log={log} today={today} onEdit={() => setSheet({ editing: h })} dim />)}
            </Section>
          )}
          <p className="mx-6 mt-3 text-[13px] leading-snug text-[color:var(--ink-3)]">Punkte zeigen die letzten 7 Tage. <Zap size={11} className="inline text-[color:var(--accent)]" /> hakt sich selbst ab. Antippen zum Ändern.</p>
        </>
      )}
      <HabitSheet open={!!sheet} editing={sheet?.editing ?? null} habits={habits} onClose={() => setSheet(null)} />
    </Screen>
  )
}

export function HabitsToday() {
  const s = useSettings()
  const push = useNav((n) => n.push)
  const habits = s.habits ?? []
  const today = todayKey()
  const due = habits.filter((h) => isDue(h, today))
  const p = dayProgress(habits, s.habitLog, today)
  if (!habits.length)
    return (
      <button onClick={() => push({ name: 'habits' })} className="press mx-4 mt-4 flex w-[calc(100%-2rem)] items-center gap-4 rounded-[22px] bg-[var(--surface)] p-5 text-left shadow-[var(--shadow-soft)]">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--color-sage)_18%,transparent)] text-[color:var(--color-sage)]"><Sparkles size={23} /></span>
        <span className="min-w-0 flex-1"><span className="block text-[17px] font-semibold">Gewohnheiten aufbauen</span><span className="block text-[13px] text-[color:var(--ink-3)]">Jeden Tag abhaken, Serie aufbauen</span></span>
        <ChevronRight size={18} className="text-[color:var(--ink-3)]" />
      </button>
    )
  if (!due.length) return null
  return (
    <section className="mx-4 mt-4 overflow-hidden rounded-[22px] bg-[var(--surface)] shadow-[var(--shadow-soft)]">
      <button onClick={() => push({ name: 'habits' })} className="press flex w-full items-center justify-between px-5 pb-1 pt-4">
        <span className="text-[14px] font-medium text-[color:var(--ink-2)]">Gewohnheiten</span>
        <span className="flex items-center gap-1 text-[14px] font-semibold text-[color:var(--color-sage)]"><span className="num">{p.done}/{p.due}</span><ChevronRight size={16} className="text-[color:var(--ink-3)]" /></span>
      </button>
      <div className="px-1 pb-1">
        {due.slice(0, 6).map((h) => {
          const done = isDone(h, today, s.habitLog)
          const st = streak(h, s.habitLog, today)
          return (
            <div key={h.id} className="flex items-center gap-3 px-4 py-2">
              <span className="text-[22px]">{h.emoji}</span>
              <span className={cx('min-w-0 flex-1 truncate text-[16px]', done && 'text-[color:var(--ink-3)] line-through decoration-[color:var(--ink-3)]/50')}>{h.title}</span>
              {st > 1 && <span className="num flex items-center gap-0.5 text-[13px] font-semibold text-[color:var(--color-ember)]"><Flame size={13} className="fill-current" />{st}</span>}
              <CheckButton done={done} label={h.title} onClick={() => void toggle(h, today, habits)} />
            </div>
          )
        })}
      </div>
    </section>
  )
}
