import { useLiveQuery } from 'dexie-react-hooks'
import { bestStreak, perfectDays } from '@/features/habits/habits'
import { Apple, Gauge, PersonStanding, Repeat, ScanLine, ArrowDownRight, ArrowUpRight, Camera, Dumbbell, Flame, Star, ChevronLeft, ChevronRight, Lock, Medal, Minus, Ruler, Trash2, Trophy } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useCatalog, useProfile, useSettings } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { db } from '@/db/db'
import { todayKey, uid } from '@/lib/id'
import type { Measurement, ProgressPhoto } from '@/lib/types'
import { useTargets } from '@/features/nutrition/NutritionScreens'
import { startOfWeek } from '@/features/today/TodayScreen'
import { Button, Row, Screen, Section, Segmented, Sheet, Stepper, TextField, cx } from '@/ui'
import { BodyMap, REGION_DE } from './BodyMap'
import { ChallengeSection } from './ChallengeViews'
import { RankCard } from './RankViews'
import { toast, undoable } from '@/ui/feedback'
import { computeRanks, tierOf } from './ranks'
import { levelFromXp, totalXp } from './xp'
import { computeBadges, muscleLoad, personalRecords, weekSummary, type Badge, type Region } from './stats'

/** Exponentially smoothed trend, like a 10-day moving average but responsive. */
export function trend(values: number[], alpha = 0.2): number[] {
  const out: number[] = []
  values.forEach((v, i) => out.push(i === 0 ? v : out[i - 1] + alpha * (v - out[i - 1])))
  return out
}

function WeightChart({ points }: { points: { date: string; kg: number }[] }) {
  if (points.length < 2) return <p className="px-4 py-6 text-center text-[15px] text-[color:var(--ink-2)]">Ab zwei Einträgen siehst du hier deinen Verlauf.</p>
  const W = 340, H = 140, P = 10
  const kgs = points.map((p) => p.kg)
  const t = trend(kgs)
  const min = Math.min(...kgs, ...t) - 0.5
  const max = Math.max(...kgs, ...t) + 0.5
  const x = (i: number) => P + (i / (points.length - 1)) * (W - 2 * P)
  const y = (v: number) => H - P - ((v - min) / (max - min)) * (H - 2 * P)
  const line = t.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Gewichtsverlauf von ${kgs[0]} auf ${kgs[kgs.length - 1]} kg`}>
      {kgs.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={2.6} fill="var(--ink-3)" />)}
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const fmtDate = (t: number | string) => new Date(typeof t === 'string' ? `${t}T12:00:00` : t).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' })

function useAllData() {
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  const food = useLiveQuery(() => db.foodLog.toArray(), [])
  const water = useLiveQuery(() => db.water.toArray(), [])
  return { sessions: sessions ?? [], food: food ?? [], water: water ?? [], ready: !!sessions && !!food && !!water }
}

export function useBadges(): Badge[] {
  const catalog = useCatalog()
  const profile = useProfile()
  const settings = useSettings()
  const t = useTargets()
  const { sessions, food, water, ready } = useAllData()
  const badges = useMemo(() => {
    if (!catalog) return []
    const level = levelFromXp(totalXp(sessions)).level
    const rankIndex = profile ? tierOf(computeRanks(sessions, catalog, profile).overall).index : 0
    const skills = settings.skills ?? []
    return computeBadges({
      sessions, catalog, food, water, waterGoal: settings.waterGoalMl, proteinGoal: t.protein, daysPerWeek: profile?.daysPerWeek ?? 3,
      level, rankIndex,
      skillStages: skills.reduce((a, s) => a + s.stage, 0),
      skillsMastered: skills.filter((s) => s.done).length,
      challengesDone: settings.challengesDone?.length ?? 0,
      habitStreak: bestStreak(settings.habits ?? [], settings.habitLog, todayKey()),
      perfectDays: perfectDays(settings.habits ?? [], settings.habitLog),
      postureChecks: settings.postureChecks?.length ?? 0,
    })
  }, [catalog, sessions, food, water, settings.waterGoalMl, settings.skills, settings.challengesDone, settings.habits, settings.habitLog, settings.postureChecks, t.protein, profile])

  // tell once about newly unlocked badges
  const unlocked = badges.filter((b) => b.unlocked).map((b) => b.id).join()
  useEffect(() => {
    if (!ready || !catalog || !unlocked) return
    const key = 'forge-badges-seen'
    const seenRaw = localStorage.getItem(key)
    const ids = unlocked.split(',')
    if (seenRaw !== null) {
      const seen = new Set(seenRaw.split(','))
      const fresh = badges.filter((b) => b.unlocked && !seen.has(b.id))
      for (const b of fresh.slice(0, 3)) toast(`Neues Abzeichen: ${b.title}`)
    }
    localStorage.setItem(key, ids.join(','))
  }, [unlocked, ready, catalog])
  return badges
}

const MEDAL = { 1: '#c27a4a', 2: '#b8c2cc', 3: '#f2c14e' } as const
const BADGE_ICON = { training: Dumbbell, consistency: Flame, strength: Trophy, nutrition: Apple, progress: Star } as const

/** A medal: bronze, silver or gold metal with the badge's icon. Locked ones show the progress ring. */
export function BadgeTile({ b, small }: { b: Badge; small?: boolean }) {
  const metal = MEDAL[b.tier]
  const Icon = BADGE_ICON[b.group]
  return (
    <div className={cx('flex flex-col items-center text-center', small ? 'w-[84px] shrink-0' : '')}>
      <div
        className="relative grid h-16 w-16 place-items-center rounded-full"
        style={
          b.unlocked
            ? { background: `radial-gradient(circle at 32% 28%, color-mix(in srgb, ${metal} 40%, white), ${metal} 55%, color-mix(in srgb, ${metal} 60%, black))`, boxShadow: `0 4px 14px color-mix(in srgb, ${metal} 45%, transparent), inset 0 0 0 3px rgba(255,255,255,0.35)` }
            : { background: 'var(--fill)', color: 'var(--ink-3)' }
        }
      >
        {b.unlocked ? <Icon size={28} strokeWidth={2.2} className="text-black/60" /> : <Lock size={20} />}
        {!b.unlocked && b.progress > 0 && (
          <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="32" cy="32" r="30" fill="none" stroke={metal} strokeWidth="3" strokeDasharray={`${b.progress * 188.5} 188.5`} strokeLinecap="round" />
          </svg>
        )}
      </div>
      <div className={cx('mt-1.5 text-[13px] font-semibold leading-tight', !b.unlocked && 'text-[color:var(--ink-2)]')}>{b.title}</div>
      {!small && <div className="mt-0.5 text-[12px] leading-tight text-[color:var(--ink-3)]">{b.text}</div>}
    </div>
  )
}

function Delta({ now, before, unit, invert }: { now: number; before: number; unit: string; invert?: boolean }) {
  const d = now - before
  if (!before || Math.abs(d) < 0.5) return <span className="flex items-center gap-0.5 text-[color:var(--ink-3)]"><Minus size={14} /> gleich</span>
  const good = invert ? d < 0 : d > 0
  const Icon = d > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cx('num flex items-center gap-0.5 font-semibold', good ? 'text-[color:var(--color-sage)]' : 'text-[color:var(--color-sun)]')}>
      <Icon size={15} /> {d > 0 ? '+' : ''}{Math.round(d).toLocaleString('de-CH')} {unit}
    </span>
  )
}

function MonthCalendar({ days }: { days: Set<string> }) {
  const [offset, setOffset] = useState(0)
  const first = new Date()
  first.setDate(1)
  first.setMonth(first.getMonth() + offset)
  const start = (first.getDay() + 6) % 7
  const len = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const today = todayKey()
  const key = (d: number) => `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const count = Array.from({ length: len }, (_, i) => key(i + 1)).filter((k) => days.has(k)).length
  return (
    <div className="px-4 py-3">
      <div className="mb-2 flex items-center justify-between">
        <button aria-label="Vorheriger Monat" onClick={() => setOffset(offset - 1)} className="press p-1"><ChevronLeft size={20} /></button>
        <span className="text-[15px] font-semibold">{first.toLocaleDateString('de-CH', { month: 'long', year: 'numeric' })}, {count} {count === 1 ? 'Training' : 'Trainings'}</span>
        <button aria-label="Nächster Monat" onClick={() => setOffset(offset + 1)} disabled={offset >= 0} className="press p-1 disabled:opacity-30"><ChevronRight size={20} /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[12px] text-[color:var(--ink-3)]">
        {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => <span key={d}>{d}</span>)}
        {Array.from({ length: start }, (_, i) => <span key={`e${i}`} />)}
        {Array.from({ length: len }, (_, i) => {
          const k = key(i + 1)
          const on = days.has(k)
          return (
            <span key={k} className={cx('num grid aspect-square place-items-center rounded-full text-[14px]', on ? 'bg-[var(--color-ember)] font-semibold text-white' : k === today ? 'ring-1 ring-[var(--ink-3)] text-[color:var(--ink)]' : 'text-[color:var(--ink)]')}>
              {i + 1}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function PhotoThumb({ p, onClick, className }: { p: ProgressPhoto; onClick?: () => void; className?: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const u = URL.createObjectURL(p.blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [p.blob])
  return (
    <button onClick={onClick} className={cx('press relative overflow-hidden rounded-[12px] bg-[var(--fill)]', className)}>
      {url && <img src={url} alt={`Fortschrittsfoto vom ${fmtDate(p.date)}`} className="h-full w-full object-cover" />}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-1.5 pb-1 pt-4 text-left text-[11px] font-semibold text-white">{fmtDate(p.date)}</span>
    </button>
  )
}

/** Shrink photos before storing (keeps the database small). */
async function compress(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, 1080 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((res) => c.toBlob((b) => res(b ?? file), 'image/jpeg', 0.82))
}

const MEASURES: { key: keyof Omit<Measurement, 'id' | 'date'>; label: string; unit: string }[] = [
  { key: 'waist', label: 'Taille', unit: 'cm' },
  { key: 'chest', label: 'Brust', unit: 'cm' },
  { key: 'hips', label: 'Hüfte', unit: 'cm' },
  { key: 'arm', label: 'Oberarm', unit: 'cm' },
  { key: 'thigh', label: 'Oberschenkel', unit: 'cm' },
  { key: 'bodyFat', label: 'Körperfett', unit: '%' },
]

export function ProgressScreen() {
  const profile = useProfile()
  const catalog = useCatalog()
  const push = useNav((s) => s.push)
  const { sessions, food } = useAllData()
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), [])
  const measurements = useLiveQuery(() => db.measurements.orderBy('date').toArray(), [])
  const photos = useLiveQuery(() => db.photos.orderBy('date').reverse().toArray(), [])
  const badges = useBadges()
  const [range, setRange] = useState<7 | 30>(7)
  const [view, setView] = useState<'overview' | 'body'>('overview')
  const [kg, setKg] = useState<number | null>(null)
  const [measureOpen, setMeasureOpen] = useState(false)
  const [m, setM] = useState<Record<string, string>>({})
  const [pose, setPose] = useState<ProgressPhoto['pose']>('front')
  const fileRef = useRef<HTMLInputElement>(null)

  const last = weights?.[weights.length - 1]
  const value = kg ?? last?.kg ?? profile?.weightKg ?? 75
  const done = sessions.filter((s) => s.endedAt)

  const stats = useMemo(() => {
    const sets = done.flatMap((s) => s.exercises.flatMap((e) => e.sets.filter((x) => x.done)))
    return {
      count: done.length,
      volume: Math.round(sets.reduce((a, s) => a + s.reps * (s.weightKg ?? 0), 0)),
      reps: sets.reduce((a, s) => a + (s.seconds ? 0 : s.reps), 0),
      minutes: Math.round(done.reduce((a, s) => a + (s.endedAt! - s.startedAt), 0) / 60000),
    }
  }, [done])

  const monday = startOfWeek().getTime()
  const thisWeek = weekSummary(sessions, food, monday, monday + 7 * 86400000)
  const lastWeek = weekSummary(sessions, food, monday - 7 * 86400000, monday)
  const load = useMemo(() => (catalog ? muscleLoad(sessions, catalog, Date.now() - range * 86400000) : ({} as Record<Region, number>)), [catalog, sessions, range])
  const neglected = (['chest', 'lats', 'shoulders', 'quads', 'hamstrings', 'glutes', 'abs'] as Region[]).filter((r) => !load[r])
  const records = useMemo(() => [...personalRecords(sessions).values()].filter((r) => r.e1rm || r.maxReps || r.maxSeconds).sort((a, b) => Math.max(b.e1rm?.date ?? 0, b.maxReps?.date ?? 0, b.maxSeconds?.date ?? 0) - Math.max(a.e1rm?.date ?? 0, a.maxReps?.date ?? 0, a.maxSeconds?.date ?? 0)), [sessions])
  const trainedDays = useMemo(() => new Set(done.map((s) => todayKey(new Date(s.startedAt)))), [done])
  const lastM = measurements?.[measurements.length - 1]
  const firstM = measurements?.[0]

  const saveWeight = async () => {
    const date = todayKey()
    const existing = await db.weights.where('date').equals(date).first()
    await db.weights.put({ id: existing?.id ?? uid(), date, kg: value })
    if (profile) await db.profile.put({ ...profile, weightKg: value })
    setKg(null)
    toast(`${value.toFixed(1)} kg eingetragen`)
  }
  const t = weights && weights.length ? trend(weights.map((w) => w.kg)) : []
  const change = weights && weights.length > 1 ? Math.round((t[t.length - 1] - weights[0].kg) * 10) / 10 : 0
  const unlocked = badges.filter((b) => b.unlocked)
  const nextUp = badges.filter((b) => !b.unlocked).sort((a, b) => b.progress - a.progress)

  return (
    <Screen title="Fortschritt">
      <div className="mx-4 mb-1 mt-1">
        <Segmented value={view} onChange={setView} options={[{ value: 'overview', label: 'Übersicht' }, { value: 'body', label: 'Körper' }]} />
      </div>
      {view === 'overview' ? (
        <>
      <RankCard />
      <div className="mx-4 mt-2 grid grid-cols-2 gap-2.5">
        {[
          [stats.count, 'Trainings'],
          [stats.minutes, 'Minuten'],
          [stats.reps, 'Wiederholungen'],
          [stats.volume >= 10000 ? `${Math.round(stats.volume / 100) / 10}k` : stats.volume, 'kg bewegt'],
        ].map(([v, l]) => (
          <div key={l} className="rounded-[16px] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]">
            <div className="num text-[30px] font-bold leading-none">{v}</div>
            <div className="mt-1 text-[14px] text-[color:var(--ink-2)]">{l}</div>
          </div>
        ))}
      </div>

      <Section title="Diese Woche im Vergleich zur letzten">
        <Row title="Trainings" value={<span className="flex items-center gap-2"><span className="num font-semibold text-[color:var(--ink)]">{thisWeek.workouts}</span><Delta now={thisWeek.workouts} before={lastWeek.workouts} unit="" /></span>} />
        <Row title="Bewegtes Gewicht" value={<span className="flex items-center gap-2"><span className="num font-semibold text-[color:var(--ink)]">{thisWeek.volume.toLocaleString('de-CH')} kg</span><Delta now={thisWeek.volume} before={lastWeek.volume} unit="kg" /></span>} />
        <Row title="Ø Kalorien" subtitle={thisWeek.loggedDays ? `${thisWeek.loggedDays} Tage eingetragen` : 'Noch nichts eingetragen'} value={<span className="num font-semibold text-[color:var(--ink)]">{thisWeek.avgKcal || '–'}</span>} />
        <Row title="Ø Protein" value={<span className="flex items-center gap-2"><span className="num font-semibold text-[color:var(--ink)]">{thisWeek.avgProtein ? `${thisWeek.avgProtein} g` : '–'}</span>{thisWeek.avgProtein > 0 && <Delta now={thisWeek.avgProtein} before={lastWeek.avgProtein} unit="g" />}</span>} />
      </Section>

      <Section title="Trainierte Muskeln" footer={neglected.length && done.length ? `Wenig trainiert: ${neglected.map((r) => REGION_DE[r]).join(', ')}.` : 'Je kräftiger die Farbe, desto mehr Sätze hat der Muskel bekommen.'}>
        <div className="px-3 pt-3">
          <Segmented value={range} onChange={setRange} options={[{ value: 7, label: '7 Tage' }, { value: 30, label: '30 Tage' }]} />
        </div>
        <BodyMap load={load} max={range === 7 ? 12 : 40} female={profile?.sex === 'female'} />
      </Section>

      <ChallengeSection />

      <Section title="Abzeichen">
        <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 py-4">
          {[...unlocked.slice().reverse(), ...nextUp.slice(0, 6)].map((b) => <BadgeTile key={b.id} b={b} small />)}
        </div>
        <Row icon={Medal} iconColor="var(--color-sun)" title="Alle Abzeichen" value={`${unlocked.length}/${badges.length}`} chevron onClick={() => push({ name: 'badges' })} />
      </Section>

      <Section title="Persönliche Rekorde">
        {records.length === 0 && <p className="px-4 py-4 text-[15px] text-[color:var(--ink-2)]">Nach ein paar Trainings siehst du hier deine Bestleistungen.</p>}
        {records.slice(0, 5).map((r) => (
          <Row
            key={r.exerciseId}
            icon={Trophy}
            iconColor="var(--color-sun)"
            onClick={() => push({ name: 'exercise', id: r.exerciseId })}
            title={catalog?.get(r.exerciseId)?.title ?? r.exerciseId}
            subtitle={r.e1rm ? `${r.e1rm.reps} × ${r.e1rm.weight} kg, ${fmtDate(r.e1rm.date)}` : r.maxReps ? `${fmtDate(r.maxReps.date)}` : r.maxSeconds ? fmtDate(r.maxSeconds.date) : ''}
            value={<span className="num font-semibold text-[color:var(--ink)]">{r.e1rm ? `${r.e1rm.value} kg` : r.maxReps ? `${r.maxReps.value} Wdh.` : `${r.maxSeconds!.value} s`}</span>}
          />
        ))}
        {records.length > 5 && <Row title={<span className="text-[color:var(--accent)]">Alle {records.length} Rekorde</span>} chevron onClick={() => push({ name: 'records' })} />}
      </Section>

      <Section title="Kalender">
        <MonthCalendar days={trainedDays} />
      </Section>

        </>
      ) : (
        <>
      <AnalyseCards />
      <Section title="Körpergewicht" footer="Die Linie zeigt den geglätteten Trend. Tägliche Schwankungen durch Wasser und Essen fallen so weniger ins Gewicht.">
        <div className="flex items-end justify-between px-4 pt-4">
          <div>
            <div className="num text-[34px] font-bold leading-none">{last?.kg ?? '–'} <span className="text-[17px] text-[color:var(--ink-2)]">kg</span></div>
            {change !== 0 && <div className="num mt-1 text-[14px] text-[color:var(--ink-2)]">{change > 0 ? '+' : ''}{change} kg seit Beginn</div>}
          </div>
        </div>
        <div className="px-2 pt-2"><WeightChart points={weights ?? []} /></div>
        <div className="flex items-center justify-between gap-3 border-t border-[color:var(--line)] px-4 py-3">
          <Stepper value={value} step={0.1} min={30} max={250} format={(v) => `${v.toFixed(1)} kg`} onChange={setKg} />
          <Button size="sm" onClick={saveWeight}>Heute eintragen</Button>
        </div>
      </Section>

      <Section title="Körpermasse" footer={lastM ? `Zuletzt gemessen am ${fmtDate(lastM.date)}. Miss immer zur gleichen Tageszeit.` : 'Miss einmal pro Woche oder alle zwei Wochen, morgens vor dem Essen.'}>
        {lastM &&
          MEASURES.filter((x) => lastM[x.key] !== undefined).map((x) => {
            const now = lastM[x.key]!
            const before = firstM && firstM.id !== lastM.id ? firstM[x.key] : undefined
            const d = before !== undefined ? Math.round((now - before) * 10) / 10 : 0
            return <Row key={x.key} title={x.label} value={<span className="num">{now} {x.unit}{d ? <span className="ml-2 text-[13px] text-[color:var(--ink-3)]">{d > 0 ? '+' : ''}{d}</span> : null}</span>} />
          })}
        <Row icon={Ruler} iconColor="var(--color-sky)" title={<span className="text-[color:var(--accent)]">Masse eintragen</span>} onClick={() => { setM({}); setMeasureOpen(true) }} />
      </Section>

      <Section title="Fortschrittsfotos" footer="Bleiben nur auf deinem Gerät. Gleiches Licht und gleiche Pose machen den Vergleich einfacher.">
        {photos && photos.length > 0 && (
          <div className="grid grid-cols-3 gap-2 p-3">
            {photos.slice(0, 6).map((p) => <PhotoThumb key={p.id} p={p} className="aspect-[3/4]" onClick={() => push({ name: 'photos' })} />)}
          </div>
        )}
        <div className="flex items-center gap-2 border-t border-[color:var(--line)] p-3">
          <div className="flex-1"><Segmented value={pose} onChange={setPose} options={[{ value: 'front', label: 'Vorne' }, { value: 'side', label: 'Seite' }, { value: 'back', label: 'Hinten' }]} /></div>
          <Button size="sm" icon={Camera} onClick={() => fileRef.current?.click()}>Foto</Button>
        </div>
        {photos && photos.length >= 2 && <Row title={<span className="text-[color:var(--accent)]">Vorher und nachher vergleichen</span>} chevron onClick={() => push({ name: 'photos' })} />}
      </Section>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          await db.photos.put({ id: uid(), date: todayKey(), pose, blob: await compress(f) })
          e.target.value = ''
        }}
      />

      <Sheet open={measureOpen} onClose={() => setMeasureOpen(false)} title="Masse eintragen">
        <Section>
          {MEASURES.map((x) => (
            <TextField key={x.key} label={x.label} value={m[x.key] ?? ''} onChange={(v) => setM({ ...m, [x.key]: v })} inputMode="decimal" suffix={x.unit} placeholder={lastM?.[x.key] !== undefined ? String(lastM[x.key]) : ''} />
          ))}
        </Section>
        <div className="mx-4 mt-4">
          <Button
            className="w-full"
            disabled={!Object.values(m).some((v) => parseFloat(v.replace(',', '.')) > 0)}
            onClick={async () => {
              const entry: Measurement = { id: uid(), date: todayKey() }
              for (const x of MEASURES) {
                const v = parseFloat((m[x.key] ?? '').replace(',', '.'))
                if (v > 0) entry[x.key] = v
              }
              await db.measurements.put(entry)
              setMeasureOpen(false)
              toast('Masse gespeichert')
            }}
          >
            Speichern
          </Button>
        </div>
      </Sheet>
        </>
      )}
    </Screen>
  )
}

// ---------------------------------------------------------------------------
export function BadgesScreen() {
  const badges = useBadges()
  const groups: [Badge['group'], string][] = [['progress', 'Level, Rang und Skills'], ['training', 'Training'], ['consistency', 'Regelmässigkeit'], ['strength', 'Kraft'], ['nutrition', 'Ernährung']]
  return (
    <Screen title="Abzeichen" back="Fortschritt">
      <p className="px-5 text-[15px] text-[color:var(--ink-2)]">{badges.filter((b) => b.unlocked).length} von {badges.length} freigeschaltet. Bronze, Silber und Gold zeigen, wie schwer ein Abzeichen ist. Der Ring zeigt, wie nah du dran bist.</p>
      {groups.map(([g, label]) => (
        <Section key={g} title={label}>
          <div className="grid grid-cols-3 gap-x-2 gap-y-5 px-3 py-5">
            {badges.filter((b) => b.group === g).map((b) => <BadgeTile key={b.id} b={b} />)}
          </div>
        </Section>
      ))}
    </Screen>
  )
}

export function RecordsScreen() {
  const catalog = useCatalog()
  const push = useNav((s) => s.push)
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  const records = useMemo(() => [...personalRecords(sessions ?? []).values()].filter((r) => r.e1rm || r.maxReps || r.maxSeconds), [sessions])
  const sorted = records.sort((a, b) => (catalog?.get(a.exerciseId)?.title ?? '').localeCompare(catalog?.get(b.exerciseId)?.title ?? '', 'de'))
  return (
    <Screen title="Rekorde" back="Fortschritt">
      <Section footer="Bei Gewichtsübungen zählt das geschätzte Maximalgewicht für eine Wiederholung (1RM).">
        {sorted.map((r) => (
          <Row
            key={r.exerciseId}
            chevron
            onClick={() => push({ name: 'exercise', id: r.exerciseId })}
            title={catalog?.get(r.exerciseId)?.title ?? r.exerciseId}
            subtitle={r.e1rm ? `${r.e1rm.reps} × ${r.e1rm.weight} kg am ${fmtDate(r.e1rm.date)}` : r.maxReps ? `am ${fmtDate(r.maxReps.date)}` : r.maxSeconds ? `am ${fmtDate(r.maxSeconds.date)}` : ''}
            value={<span className="num font-semibold text-[color:var(--ink)]">{r.e1rm ? `${r.e1rm.value} kg` : r.maxReps ? `${r.maxReps.value} Wdh.` : `${r.maxSeconds!.value} s`}</span>}
          />
        ))}
      </Section>
    </Screen>
  )
}

export function PhotosScreen() {
  const photos = useLiveQuery(() => db.photos.orderBy('date').toArray(), [])
  const [a, setA] = useState<string | null>(null)
  const [b, setB] = useState<string | null>(null)
  const [split, setSplit] = useState(50)
  const [del, setDel] = useState<ProgressPhoto | null>(null)
  const list = photos ?? []
  const before = list.find((p) => p.id === a) ?? list[0]
  const after = list.find((p) => p.id === b) ?? list[list.length - 1]
  const [urls, setUrls] = useState<{ a?: string; b?: string }>({})
  useEffect(() => {
    const ua = before ? URL.createObjectURL(before.blob) : undefined
    const ub = after ? URL.createObjectURL(after.blob) : undefined
    setUrls({ a: ua, b: ub })
    return () => {
      if (ua) URL.revokeObjectURL(ua)
      if (ub) URL.revokeObjectURL(ub)
    }
  }, [before, after])

  return (
    <Screen title="Fotos" back="Fortschritt">
      {list.length >= 2 && urls.a && urls.b ? (
        <>
          <div className="relative mx-4 aspect-[3/4] overflow-hidden rounded-[20px] bg-black">
            <img src={urls.b} alt="Nachher" className="absolute inset-0 h-full w-full object-cover" />
            <img src={urls.a} alt="Vorher" className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
            <div className="absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${split}%` }} />
            <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[12px] font-semibold text-white">{fmtDate(before!.date)}</span>
            <span className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[12px] font-semibold text-white">{fmtDate(after!.date)}</span>
          </div>
          <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(+e.target.value)} aria-label="Vergleich verschieben" className="mx-6 mt-3 block w-[calc(100%-3rem)] accent-[var(--accent)]" />
          <p className="mx-6 mt-1 text-center text-[13px] text-[color:var(--ink-3)]">Tippe unten auf ein Foto: kurz = Vorher, zweites = Nachher.</p>
        </>
      ) : (
        <p className="mx-6 mt-4 text-center text-[15px] text-[color:var(--ink-2)]">Ab zwei Fotos kannst du hier Vorher und Nachher vergleichen.</p>
      )}
      <div className="mx-4 mt-4 grid grid-cols-3 gap-2">
        {[...list].reverse().map((p) => (
          <div key={p.id} className="relative">
            <PhotoThumb p={p} className={cx('aspect-[3/4] w-full', (p.id === before?.id || p.id === after?.id) && 'ring-2 ring-[var(--accent)]')} onClick={() => (a && !b ? setB(p.id) : (setA(p.id), setB(null)))} />
            <button aria-label="Foto löschen" onClick={() => setDel(p)} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/50 text-white"><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
      <Sheet open={!!del} onClose={() => setDel(null)} title="Foto löschen?">
        <div className="mx-4 mt-3 space-y-2">
          <Button variant="danger" className="w-full" onClick={async () => { if (del) { const ph = del; await db.photos.delete(ph.id); undoable('Foto gelöscht', () => db.photos.put(ph)) } setDel(null) }}>Löschen</Button>
          <Button variant="plain" className="w-full" onClick={() => setDel(null)}>Abbrechen</Button>
        </div>
      </Sheet>
    </Screen>
  )
}

/** Entry to the physique scan and the strength test, with the latest results. */
function AnalyseCards() {
  const s = useSettings()
  const push = useNav((n) => n.push)
  const scan = s.physiqueScans?.[s.physiqueScans.length - 1]
  const test = s.strengthTests?.[s.strengthTests.length - 1]
  const posture = s.postureChecks?.[s.postureChecks.length - 1]
  const when = (d?: string) => (d ? `Zuletzt am ${new Date(`${d}T12:00:00`).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' })}` : undefined)
  return (
    <div className="mx-4 mt-3 grid grid-cols-2 gap-2.5">
      {([
        [ScanLine, 'Körper-Scan', when(scan?.date) ?? 'Muskeln und Balance mit der Kamera messen', 'var(--color-sky)', () => push({ name: 'physique' })],
        [Gauge, 'Stärketest', test ? `${test.score} von 100. ${when(test.date)}` : 'Finde deine Grenzen, der Plan passt sich an', 'var(--accent)', () => push({ name: 'strengthTest' })],
        [PersonStanding, 'Haltung', posture ? `${posture.score} von 100. ${when(posture.date)}` : 'Kopf, Schultern, Becken prüfen, mit Übungen', 'var(--color-sage)', () => push({ name: 'posture' })],
        [Repeat, 'Gewohnheiten', s.habits?.length ? `${s.habits.length} aktiv, jeden Tag abhaken` : 'Kleine Dinge jeden Tag, mit Serie', 'var(--color-ember)', () => push({ name: 'habits' })],
      ] as const).map(([Icon, title, sub, color, go]) => (
        <button key={title} onClick={go} className="press flex flex-col items-start gap-2.5 rounded-[18px] bg-[var(--surface)] p-4 text-left shadow-[var(--shadow-soft)]">
          <span className="grid h-10 w-10 place-items-center rounded-[12px]" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}><Icon size={21} /></span>
          <span><span className="block text-[16px] font-semibold">{title}</span><span className="block text-[13px] leading-snug text-[color:var(--ink-3)]">{sub}</span></span>
        </button>
      ))}
    </div>
  )
}
