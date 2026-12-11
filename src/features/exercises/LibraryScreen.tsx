import { useLiveQuery } from 'dexie-react-hooks'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { useCatalog, useProfile } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { EQUIPMENT_DE, MUSCLE_DE, hasEquipment } from '@/lib/exercises'
import type { Equipment, Exercise, Session } from '@/lib/types'
import { db } from '@/db/db'
import { Chip, Screen } from '@/ui'
import { offscreen, useProgressive } from '@/ui/progressive'
import { ExerciseImage } from './ExerciseImage'

const MUSCLE_GROUPS: { label: string; muscles: string[] }[] = [
  { label: 'Brust', muscles: ['chest'] },
  { label: 'Rücken', muscles: ['lats', 'middle back', 'lower back', 'traps'] },
  { label: 'Schultern', muscles: ['shoulders'] },
  { label: 'Arme', muscles: ['biceps', 'triceps', 'forearms'] },
  { label: 'Beine', muscles: ['quadriceps', 'hamstrings', 'calves', 'adductors', 'abductors'] },
  { label: 'Po', muscles: ['glutes'] },
  { label: 'Bauch', muscles: ['abdominals'] },
]

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export function filterExercises(list: Exercise[], q: string, group: string | null, equipment: Equipment[] | null, stretching: boolean): Exercise[] {
  const nq = norm(q.trim())
  const g = MUSCLE_GROUPS.find((m) => m.label === group)
  return list
    .filter((e) => (stretching ? e.category === 'stretching' : e.category !== 'stretching'))
    .filter((e) => !g || e.primary.some((m) => g.muscles.includes(m)))
    .filter((e) => !equipment || hasEquipment(e, equipment))
    .filter((e) => !nq || norm(e.title).includes(nq) || norm(e.name).includes(nq))
    .sort((a, b) => Number(b.curated) - Number(a.curated) || a.title.localeCompare(b.title, 'de'))
}

export type Usage = Map<string, { count: number; last: number }>

/** How often and when you last did each exercise (only sessions with at least one finished set count). */
export function exerciseUsage(sessions: Session[]): Usage {
  const out: Usage = new Map()
  for (const s of sessions) {
    for (const e of s.exercises) {
      if (!e.sets.some((x) => x.done)) continue
      const u = out.get(e.exerciseId) ?? { count: 0, last: 0 }
      u.count += 1
      u.last = Math.max(u.last, s.startedAt)
      out.set(e.exerciseId, u)
    }
  }
  return out
}

/**
 * Your exercises on top: "Zuletzt gemacht" (newest first) and "Am häufigsten" (most sessions),
 * then everything else. Each exercise appears once.
 */
export function splitByUsage(list: Exercise[], usage: Usage, n = 5): { recent: Exercise[]; frequent: Exercise[]; rest: Exercise[] } {
  const used = list.filter((e) => usage.has(e.id))
  const recent = [...used].sort((a, b) => usage.get(b.id)!.last - usage.get(a.id)!.last || usage.get(b.id)!.count - usage.get(a.id)!.count).slice(0, n)
  const taken = new Set(recent.map((e) => e.id))
  const frequent = used
    .filter((e) => !taken.has(e.id) && usage.get(e.id)!.count >= 2)
    .sort((a, b) => usage.get(b.id)!.count - usage.get(a.id)!.count || usage.get(b.id)!.last - usage.get(a.id)!.last)
    .slice(0, n)
  frequent.forEach((e) => taken.add(e.id))
  return { recent, frequent, rest: list.filter((e) => !taken.has(e.id)) }
}

function usageText(u: { count: number; last: number }, now = Date.now()): string {
  const days = Math.floor((new Date(now).setHours(0, 0, 0, 0) - new Date(u.last).setHours(0, 0, 0, 0)) / 86400000)
  const when = days <= 0 ? 'heute' : days === 1 ? 'gestern' : days < 14 ? `vor ${days} Tagen` : new Date(u.last).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' })
  return `Zuletzt ${when}, ${u.count}× gemacht`
}

export function ExerciseRow({ ex, onClick, right, subtitle }: { ex: Exercise; onClick: () => void; right?: React.ReactNode; subtitle?: React.ReactNode }) {
  return (
    <button onClick={onClick} style={offscreen(72)} className="group flex w-full items-center gap-3 pl-3 text-left active:bg-[var(--fill)]">
      <ExerciseImage ex={ex} className="h-14 w-14 shrink-0" />
      <div className="flex min-h-[72px] min-w-0 flex-1 items-center gap-2 border-b border-[color:var(--line)] py-2 pr-4 group-last:border-b-0">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[17px] font-medium">{ex.title}</div>
          <div className="truncate text-[14px] text-[color:var(--ink-2)]">
            {subtitle ?? (
              <>
                {ex.primary.map((m) => MUSCLE_DE[m] ?? m).join(', ')}
                {ex.requires.length > 0 && `, ${ex.requires.map((r) => EQUIPMENT_DE[r]).join(', ')}`}
              </>
            )}
          </div>
        </div>
        {right}
      </div>
    </button>
  )
}

export function LibraryScreen({ onPick, title = 'Übungen', back, right }: { onPick?: (ex: Exercise) => void; title?: string; back?: boolean | string; right?: React.ReactNode }) {
  const catalog = useCatalog()
  const profile = useProfile()
  const push = useNav((s) => s.push)
  const [q, setQ] = useState('')
  const dq = useDeferredValue(q)
  const [group, setGroup] = useState<string | null>(null)
  const [mine, setMine] = useState(true)
  const [stretch, setStretch] = useState(false)
  const all = useMemo(() => (catalog ? [...catalog.values()] : []), [catalog])
  const list = useMemo(
    () => filterExercises(all, dq, group, mine && profile ? profile.equipment : null, stretch),
    [all, dq, group, mine, profile, stretch],
  )
  // your own exercises first: what you did last and what you do most
  const sessions = useLiveQuery(() => db.sessions.orderBy('startedAt').reverse().limit(300).toArray(), [])
  const usage = useMemo(() => exerciseUsage(sessions ?? []), [sessions])
  // exercises you already did always count as "your equipment" (you had what they need)
  const withOwn = useMemo(() => {
    if (!mine || !usage.size) return list
    const ids = new Set(list.map((e) => e.id))
    const extra = filterExercises(all, dq, group, null, stretch).filter((e) => usage.has(e.id) && !ids.has(e.id))
    return extra.length ? [...extra, ...list] : list
  }, [list, all, dq, group, stretch, mine, usage])
  const split = useMemo(() => {
    if (dq.trim()) {
      // searching: matches you already know come first
      const known = withOwn.filter((e) => usage.has(e.id)).sort((a, b) => usage.get(b.id)!.count - usage.get(a.id)!.count)
      return { recent: [], frequent: [], rest: [...known, ...withOwn.filter((e) => !usage.has(e.id))] }
    }
    return splitByUsage(withOwn, usage)
  }, [withOwn, usage, dq])
  const { shown: visible, more } = useProgressive(split.rest)
  const pick = (ex: Exercise) => (onPick ? onPick(ex) : push({ name: 'exercise', id: ex.id }))
  const own = (title: string, items: Exercise[]) =>
    items.length > 0 && (
      <>
        <p className="mx-5 mt-4 text-[13px] font-semibold text-[color:var(--ink-2)]">{title}</p>
        <div className="mx-4 mt-1.5 overflow-hidden rounded-[14px] bg-[var(--surface)] shadow-[var(--shadow-soft)]">
          {items.map((ex) => <ExerciseRow key={ex.id} ex={ex} subtitle={usageText(usage.get(ex.id)!)} onClick={() => pick(ex)} />)}
        </div>
      </>
    )
  const hasOwn = split.recent.length + split.frequent.length > 0

  return (
    <Screen title={title} back={back} right={right}>
      <div className="mx-4 mt-1 flex h-10 items-center gap-2 rounded-[11px] bg-[var(--fill)] px-3">
        <Search size={18} className="text-[color:var(--ink-3)]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Suchen" inputMode="search" className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-[color:var(--ink-3)]" />
        {q && (
          <button onClick={() => setQ('')} aria-label="Suche löschen" className="text-[color:var(--ink-3)]">
            <X size={18} />
          </button>
        )}
      </div>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip active={mine} onClick={() => setMine(!mine)}>
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal size={15} /> Mein Equipment
          </span>
        </Chip>
        <Chip active={stretch} onClick={() => setStretch(!stretch)}>Dehnen</Chip>
        {MUSCLE_GROUPS.map((g) => (
          <Chip key={g.label} active={group === g.label} onClick={() => setGroup(group === g.label ? null : g.label)}>
            {g.label}
          </Chip>
        ))}
      </div>
      <p className="mx-5 mt-3 text-[13px] text-[color:var(--ink-3)]">{catalog ? `${list.length} Übungen` : 'Lade Übungen …'}</p>
      {!catalog && (
        <div className="mx-4 mt-1.5 space-y-3 rounded-[14px] bg-[var(--surface)] p-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="skeleton h-14 w-14 rounded-[10px]" />
              <div className="flex-1 space-y-2"><div className="skeleton h-3.5 w-2/3 rounded" /><div className="skeleton h-3 w-1/3 rounded" /></div>
            </div>
          ))}
        </div>
      )}
      {own('Zuletzt gemacht', split.recent)}
      {own('Am häufigsten', split.frequent)}
      {visible.length > 0 && (
        <>
          {hasOwn && <p className="mx-5 mt-4 text-[13px] font-semibold text-[color:var(--ink-2)]">Alle Übungen</p>}
          <div className="mx-4 mt-1.5 overflow-hidden rounded-[14px] bg-[var(--surface)] shadow-[var(--shadow-soft)]">
            {visible.map((ex) => (
              <ExerciseRow key={ex.id} ex={ex} subtitle={usage.has(ex.id) ? usageText(usage.get(ex.id)!) : undefined} onClick={() => pick(ex)} />
            ))}
          </div>
        </>
      )}
      {more}
      {catalog && list.length === 0 && <p className="mx-8 mt-10 text-center text-[15px] text-[color:var(--ink-2)]">Keine Übung passt zu diesen Filtern. Schalte „Mein Equipment“ aus, um alle zu sehen.</p>}
    </Screen>
  )
}
