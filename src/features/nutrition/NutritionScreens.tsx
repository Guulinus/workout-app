import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'motion/react'
import { AlertTriangle, Barcode, Dumbbell, Moon, BookOpen, Check, CalendarRange, Camera, ChevronLeft, ChevronRight, Droplet, Heart, ImagePlus, Loader2, Minus, Plus, Search, ShoppingCart, Sparkles, Target, Trash2, X, Zap } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useProfile, useSetting, useSettings } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { db, getSettings, saveSettings } from '@/db/db'
import { BASIC_FOODS } from '@/data/foods'
import { DISHES } from '@/data/dishes'
import { todayKey, uid } from '@/lib/id'
import { macroTargets } from '@/lib/tdee'
import type { DayKind, Food, FoodEntry, Meal, Settings } from '@/lib/types'
import { haptic } from '@/lib/haptics'
import { findLink, forget, isSure, remember } from './foodLinks'
import { Button, Portal, Ring, Row, Screen, Section, Segmented, Sheet, Stepper, TextField, Toggle, cx } from '@/ui'
import { useWorkout } from '@/features/workout/workoutStore'
import { BarcodeScanner } from './BarcodeScanner'
import { toast, undoable } from '@/ui/feedback'
import { AlternativesCard } from './AlternativesCard'
import { fileToBitmap, preloadFoodModel, recognizeFood, type Guess } from './foodAi'
import { AiError, SHARED_KEY, analyzeFoodPhoto, effectiveKey, readNutritionLabel, toDataUrl, type AiItem, type AiResult } from './cloudAi'
import { healthReport, FREQUENCY } from './health'
import { MEALS, dayTargets, fmt, forAmount, kcalFromMacros, makeEntry, mealForTime, sumEntries } from './nutrients'
import { OffError, fetchByBarcode, lookupBarcode, searchHits, type SearchHit } from './off'
import { coach } from './coach'

const MACROS = [
  { key: 'protein', label: 'Protein', color: 'var(--color-ember)' },
  { key: 'carbs', label: 'Kohlenhydrate', color: 'var(--color-sky)' },
  { key: 'fat', label: 'Fett', color: 'var(--color-sun)' },
] as const

function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() + days)
  return todayKey(d)
}

function dateLabel(date: string): string {
  const today = todayKey()
  if (date === today) return 'Heute'
  if (date === shiftDate(today, -1)) return 'Gestern'
  if (date === shiftDate(today, 1)) return 'Morgen'
  return new Date(`${date}T12:00:00`).toLocaleDateString('de-CH', { weekday: 'short', day: 'numeric', month: 'short' })
}

/**
 * Daily targets. With a date, they follow the day type (training or rest day)
 * when "Trainings- und Ruhetage" is switched on.
 */
export function useTargets(date?: string) {
  const s = useSettings()
  const profile = useProfile()
  const fallback = profile ? macroTargets(profile) : { kcal: 2200, protein: 120, carbs: 250, fat: 70 }
  const base = {
    kcal: s.kcalTarget ?? fallback.kcal,
    protein: s.proteinTarget ?? fallback.protein,
    carbs: s.carbsTarget ?? fallback.carbs,
    fat: s.fatTarget ?? fallback.fat,
    water: s.waterGoalMl,
  }
  const kind = useDayKind(date)
  if (!date || s.dayCycling === false || !kind) return { ...base, kind: undefined, base }
  return { ...dayTargets(base, kind.kind, s.cyclePct ?? 10), kind: kind.kind, auto: kind.auto, base }
}

/** Training day if a workout was done (or is running) that day, otherwise rest day. Can be overridden per day. */
export function useDayKind(date?: string): { kind: DayKind; auto: boolean } | undefined {
  const s = useSettings()
  const running = useWorkout((w) => w.session)
  const trained = useLiveQuery(async () => {
    if (!date) return false
    const from = new Date(`${date}T00:00:00`).getTime()
    return (await db.sessions.where('startedAt').between(from, from + 86400000).count()) > 0
  }, [date])
  if (!date || trained === undefined) return undefined
  const manual = s.dayKinds?.[date]
  if (manual) return { kind: manual, auto: false }
  const active = !!running && todayKey(new Date(running.startedAt)) === date
  return { kind: trained || active ? 'training' : 'rest', auto: true }
}

export async function setDayKind(date: string, kind: DayKind | undefined, current: Settings) {
  const next = { ...(current.dayKinds ?? {}) }
  if (kind) next[date] = kind
  else delete next[date]
  // keep only the last 60 days
  const keys = Object.keys(next).sort()
  for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete next[k]
  await saveSettings({ dayKinds: next })
}

function DayKindChip({ date }: { date: string }) {
  const s = useSettings()
  const t = useTargets(date)
  if (!t.kind) return null
  const training = t.kind === 'training'
  const diff = t.kcal - t.base.kcal
  const toggle = () => {
    const next: DayKind = training ? 'rest' : 'training'
    // back to automatic when the manual choice equals what the app would pick
    void setDayKind(date, next, s)
  }
  return (
    <button onClick={toggle} className="press mx-4 mt-3 flex w-[calc(100%-2rem)] items-center gap-3 rounded-[16px] bg-[var(--surface)] px-4 py-3 text-left shadow-[var(--shadow-soft)]">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${training ? 'var(--accent)' : 'var(--color-sky)'} 16%, transparent)`, color: training ? 'var(--accent)' : 'var(--color-sky)' }}>
        {training ? <Dumbbell size={18} /> : <Moon size={18} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{training ? 'Trainingstag' : 'Ruhetag'} <span className="num font-normal text-[color:var(--ink-2)]">{diff >= 0 ? '+' : '−'}{fmt(Math.abs(diff))} kcal</span></span>
        <span className="block text-[13px] text-[color:var(--ink-3)]">{training ? 'Mehr Kohlenhydrate für Energie und Erholung.' : 'Etwas weniger Kohlenhydrate, Protein bleibt gleich.'} {t.auto ? 'Automatisch erkannt.' : 'Von dir festgelegt.'} Tippen zum Wechseln.</span>
      </span>
    </button>
  )
}

export function useDayTotals(date: string) {
  const entries = useLiveQuery(() => db.foodLog.where('date').equals(date).toArray(), [date])
  return { entries, totals: sumEntries(entries ?? []) }
}

/** Save a food locally (so it shows up under "Zuletzt") and keep its favourite flag. */
export async function rememberFood(food: Food) {
  const existing = await db.foods.get(food.id)
  await db.foods.put({ ...food, favorite: existing?.favorite ?? food.favorite ?? 0, lastUsed: Date.now() })
}

// ---------------------------------------------------------------------------
// Ring with the calories left
// ---------------------------------------------------------------------------
function KcalRing({ eaten, target }: { eaten: number; target: number }) {
  const size = 148
  const stroke = 14
  const v = Math.min(1, eaten / Math.max(1, target))
  const over = eaten > target
  const left = Math.abs(target - eaten)
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <div className="absolute inset-0">
        <Ring value={v} color={over ? 'var(--color-danger)' : 'var(--color-sage)'} track="color-mix(in srgb, var(--color-sage) 18%, transparent)" size={size} stroke={stroke} duration={900} />
      </div>
      <div className="text-center">
        <div className="num text-[34px] font-bold leading-none">{fmt(left)}</div>
        <div className="mt-1 text-[13px] font-medium text-[color:var(--ink-2)]">{over ? 'kcal zu viel' : 'kcal übrig'}</div>
      </div>
    </div>
  )
}

function MacroBar({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-[13px]">
        <span className="font-medium" style={{ color }}>{label}</span>
        <span className="num text-[color:var(--ink-2)]"><span className="font-semibold text-[color:var(--ink)]">{fmt(value)}</span>/{target} g</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full" style={{ background: `color-mix(in srgb, ${color} 18%, transparent)` }}>
        <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (value / Math.max(1, target)) * 100)}%` }} transition={{ duration: 0.7 }} />
      </div>
    </div>
  )
}

function WaterCard({ date }: { date: string }) {
  const goal = useSetting((x) => x.waterGoalMl)
  const day = useLiveQuery(() => db.water.get(date), [date])
  const ml = day?.ml ?? 0
  const glasses = Math.ceil(goal / 250)
  const set = (v: number) => db.water.put({ date, ml: Math.max(0, v) })
  return (
    <Section title="Wasser" footer={`Ein Glas = 250 ml. Ziel ${fmt(goal / 1000, 1)} l pro Tag.`}>
      <div className="flex items-center gap-3 px-4 pt-3">
        <div className="num text-[26px] font-bold">{fmt(ml / 1000, 2)} <span className="text-[15px] font-semibold text-[color:var(--ink-2)]">/ {fmt(goal / 1000, 1)} l</span></div>
        <div className="flex-1" />
        <button aria-label="Ein Glas weniger" onClick={() => set(ml - 250)} className="press grid h-9 w-9 place-items-center rounded-full bg-[var(--fill)]"><Minus size={18} /></button>
        <button aria-label="Ein Glas mehr" onClick={() => set(ml + 250)} className="press grid h-9 w-9 place-items-center rounded-full bg-[var(--color-sky)] text-white"><Plus size={18} /></button>
      </div>
      <div className="flex flex-wrap gap-1.5 px-4 pb-4 pt-3">
        {Array.from({ length: glasses }, (_, i) => (
          <button key={i} aria-label={`${i + 1} Gläser`} onClick={() => set((i + 1) * 250 === ml ? i * 250 : (i + 1) * 250)} className="press">
            <Droplet size={26} className={cx('transition-colors', i * 250 < ml ? 'fill-[var(--color-sky)] text-[color:var(--color-sky)]' : 'text-[color:var(--ink-3)]')} />
          </button>
        ))}
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Main nutrition screen (diary)
// ---------------------------------------------------------------------------
export function NutritionScreen() {
  const push = useNav((s) => s.push)
  const [date, setDate] = useState(todayKey())
  const { entries, totals } = useDayTotals(date)
  const t = useTargets(date)
  const [edit, setEdit] = useState<FoodEntry | null>(null)
  const byMeal = useMemo(() => {
    const m: Record<Meal, FoodEntry[]> = { breakfast: [], lunch: [], dinner: [], snack: [] }
    for (const e of entries ?? []) m[e.meal].push(e)
    return m
  }, [entries])
  const add = (mode: 'search' | 'barcode' | 'photo' | 'quick', meal: Meal = date === todayKey() ? mealForTime() : 'snack') => {
    // the scanner opens immediately in full screen; the result page follows after the scan
    if (mode === 'barcode') setScan(true)
    else push({ name: 'addFood', meal, date, mode })
  }
  const [scan, setScan] = useState(false)
  const [looking, setLooking] = useState<string | null>(null)
  // After a scan the result page opens directly; going back lands here again.
  const openScanned = async (code: string) => {
    const meal = date === todayKey() ? mealForTime() : 'snack'
    setLooking(code)
    try {
      const r = await lookupBarcode(code)
      if (r.kind === 'food') push({ name: 'food', food: r.food, meal, date })
      else if (r.kind === 'product') push({ name: 'product', product: r.product })
      else push({ name: 'addFood', meal, date, mode: 'barcode', code })
    } catch (e) {
      // offline: products scanned before are still known
      const cached = await db.foods.where('barcode').equals(code).first()
      if (cached) push({ name: 'food', food: cached, meal, date })
      else toast(e instanceof OffError ? e.message : 'Die Suche hat nicht geklappt.', 'error')
    }
    setLooking(null)
  }

  return (
    <Screen title="Ernährung" right={<button aria-label="Ziele" onClick={() => push({ name: 'nutritionGoals' })} className="press p-2 text-[color:var(--accent)]"><Target size={22} /></button>}>
      <div className="mx-4 flex items-center justify-between">
        <button aria-label="Vorheriger Tag" onClick={() => setDate(shiftDate(date, -1))} className="press grid h-9 w-9 place-items-center rounded-full bg-[var(--fill)]"><ChevronLeft size={20} /></button>
        <button onClick={() => setDate(todayKey())} className="text-[17px] font-semibold">{dateLabel(date)}</button>
        <button aria-label="Nächster Tag" onClick={() => setDate(shiftDate(date, 1))} className="press grid h-9 w-9 place-items-center rounded-full bg-[var(--fill)]"><ChevronRight size={20} /></button>
      </div>

      <section className="mx-4 mt-4 flex items-center gap-5 rounded-[22px] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)]">
        <KcalRing eaten={totals.kcal} target={t.kcal} />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="num text-[13px] text-[color:var(--ink-2)]"><span className="text-[17px] font-semibold text-[color:var(--ink)]">{fmt(totals.kcal)}</span> von {fmt(t.kcal)} kcal</div>
          {MACROS.map((m) => <MacroBar key={m.key} label={m.key === 'carbs' ? 'Kohlenh.' : m.label} value={totals[m.key]} target={t[m.key]} color={m.color} />)}
        </div>
      </section>
      <DayKindChip date={date} />

      <div className="mx-4 mt-4 grid grid-cols-3 gap-2.5">
        {([['barcode', Barcode, 'Barcode', 'var(--color-sage)'], ['photo', Camera, 'Foto', 'var(--color-sky)'], ['search', Search, 'Suchen', 'var(--color-ember)']] as const).map(([mode, Icon, label, color]) => (
          <button key={mode} onClick={() => add(mode)} className="press flex flex-col items-center gap-2 rounded-[18px] bg-[var(--surface)] py-4 shadow-[var(--shadow-soft)]">
            <span className="grid h-11 w-11 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}><Icon size={22} /></span>
            <span className="text-[15px] font-semibold">{label}</span>
          </button>
        ))}
      </div>

      <h2 className="mx-8 mb-1.5 mt-6 text-[13px] font-medium text-[color:var(--ink-2)]">Mahlzeiten</h2>
      <div className="mx-4 overflow-hidden rounded-[14px] bg-[var(--surface)] shadow-[var(--shadow-soft)]">
        {MEALS.map((m, mi) => {
          const list = byMeal[m.id]
          const sum = sumEntries(list)
          return (
            <div key={m.id} className={cx(mi > 0 && 'border-t border-[color:var(--line)]')}>
              <div className="flex min-h-[52px] items-center gap-3 pl-4 pr-2">
                <div className="min-w-0 flex-1">
                  <div className="text-[17px] font-semibold">{m.label}</div>
                  {list.length === 0 && <div className="text-[13px] text-[color:var(--ink-3)]">Noch nichts eingetragen</div>}
                </div>
                {list.length > 0 && <span className="num text-[15px] font-semibold text-[color:var(--ink-2)]">{fmt(sum.kcal)} kcal</span>}
                <button aria-label={`${m.label} hinzufügen`} onClick={() => add('search', m.id)} className="press grid h-9 w-9 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-[color:var(--accent)]">
                  <Plus size={20} strokeWidth={2.4} />
                </button>
              </div>
              {list.map((e) => (
                <SwipeToDelete key={e.id} onDelete={() => void deleteEntry(e)}>
                  <button onClick={() => setEdit(e)} className="flex w-full items-center gap-3 bg-[var(--surface)] py-2 pl-8 pr-4 text-left active:bg-[var(--fill)]">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px]">{e.name}</div>
                      <div className="text-[13px] text-[color:var(--ink-3)]">{fmt(e.grams)} g, {fmt(e.protein)} g Protein</div>
                    </div>
                    <span className="num shrink-0 text-[15px] text-[color:var(--ink-2)]">{fmt(e.kcal)}</span>
                  </button>
                </SwipeToDelete>
              ))}
              {list.length > 0 && <div className="h-2" />}
            </div>
          )
        })}
      </div>

      <WaterCard date={date} />

      <Section title="Planen">
        <Row icon={CalendarRange} iconColor="var(--color-plum)" title="Wochenplan" subtitle="Automatisch passend zu deinen Zielen" chevron onClick={() => push({ name: 'mealPlan' })} />
        <Row icon={BookOpen} iconColor="var(--color-ember)" title="Rezepte" chevron onClick={() => push({ name: 'recipes' })} />
        <Row icon={ShoppingCart} iconColor="var(--color-sun)" title="Einkaufsliste" chevron onClick={() => push({ name: 'shopping' })} />
      </Section>

      <EntrySheet entry={edit} onClose={() => setEdit(null)} />
      {scan && (
        <BarcodeScanner
          onClose={() => setScan(false)}
          onCode={(c) => {
            setScan(false)
            void openScanned(c)
          }}
        />
      )}
      {looking && (
        <Portal>
          <div className="fixed inset-0 z-[70] grid place-items-center bg-black/55 backdrop-blur-sm">
            <div className="flex items-center gap-3 rounded-[18px] bg-[var(--surface)] px-5 py-4 text-[16px] font-semibold shadow-xl"><Loader2 className="animate-spin" size={20} /> Produkt wird gesucht …</div>
          </div>
        </Portal>
      )}
    </Screen>
  )
}

/** Delete a diary entry, with a way back. */
async function deleteEntry(e: FoodEntry) {
  await db.foodLog.delete(e.id)
  haptic('medium')
  undoable(`${e.name} gelöscht`, () => db.foodLog.put(e))
}

/** Row that reveals a delete button when swiped to the left (like iOS lists). */
function SwipeToDelete({ children, onDelete }: { children: ReactNode; onDelete: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative overflow-hidden">
      <button aria-label="Löschen" onClick={onDelete} className="absolute inset-y-0 right-0 flex w-[88px] items-center justify-center bg-[var(--color-danger)] text-white">
        <Trash2 size={20} />
      </button>
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -88, right: 0 }}
        dragElastic={{ left: 0.5, right: 0 }}
        animate={{ x: open ? -88 : 0 }}
        transition={{ type: 'spring', damping: 30, stiffness: 400 }}
        onDragEnd={(_, info) => {
          // a long swipe deletes right away, a short one shows the button
          if (info.offset.x < -180) onDelete()
          else setOpen(info.offset.x < -44)
        }}
        onClickCapture={(ev) => {
          if (open) {
            ev.stopPropagation()
            setOpen(false)
          }
        }}
        className="relative"
      >
        {children}
      </motion.div>
    </div>
  )
}

function EntrySheet({ entry, onClose }: { entry: FoodEntry | null; onClose: () => void }) {
  const [grams, setGrams] = useState(0)
  const [meal, setMeal] = useState<Meal>('snack')
  const [food, setFood] = useState<Food | null>(null)
  useEffect(() => {
    if (!entry) return
    setGrams(entry.grams)
    setMeal(entry.meal)
    void db.foods.get(entry.foodId).then((f) => setFood(f ?? null))
  }, [entry])
  if (!entry) return <Sheet open={false} onClose={onClose}>{null}</Sheet>
  // entries keep their own values; rescale proportionally
  const per100 = food?.per100 ?? { kcal: (entry.kcal / entry.grams) * 100, protein: (entry.protein / entry.grams) * 100, carbs: (entry.carbs / entry.grams) * 100, fat: (entry.fat / entry.grams) * 100 }
  const n = forAmount(per100, grams)
  const save = async () => {
    await db.foodLog.put({ ...entry, grams, meal, kcal: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat })
    onClose()
  }
  return (
    <Sheet open={!!entry} onClose={onClose} title={entry.name}>
      <div className="mx-4 mt-2">
        <Segmented value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m.id, label: m.label.replace('Mittagessen', 'Mittag').replace('Abendessen', 'Abend') }))} />
      </div>
      <Section>
        <div className="flex items-center justify-between px-4 py-3"><span>Menge</span><Stepper value={grams} step={grams >= 100 ? 10 : 5} min={1} max={5000} format={(v) => `${v} g`} onChange={setGrams} /></div>
        <Row title="Kalorien" value={<span className="num">{fmt(n.kcal)} kcal</span>} />
        <Row title="Protein, Kohlenhydrate, Fett" value={<span className="num">{fmt(n.protein)} / {fmt(n.carbs)} / {fmt(n.fat)} g</span>} />
      </Section>
      <div className="mx-4 mt-5 space-y-2">
        <Button className="w-full" onClick={save}>Speichern</Button>
        <Button variant="danger" className="w-full" icon={Trash2} onClick={async () => { onClose(); await deleteEntry(entry) }}>Eintrag löschen</Button>
      </div>
    </Sheet>
  )
}

// ---------------------------------------------------------------------------
// Add food: search / barcode / photo / quick add
// ---------------------------------------------------------------------------
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

function FoodRow({ food, onClick, right }: { food: Food; onClick: () => void; right?: ReactNode }) {
  const serving = food.servingG ? forAmount(food.per100, food.servingG) : null
  return (
    <button onClick={onClick} className="group flex w-full items-center gap-3 pl-4 text-left active:bg-[var(--fill)]">
      {food.image ? (
        <img src={food.image} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-[10px] bg-white object-contain" />
      ) : (
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] bg-[color-mix(in_srgb,var(--color-sage)_14%,transparent)] text-[18px] font-bold text-[color:var(--color-sage)]">{food.name.slice(0, 1)}</span>
      )}
      <div className="flex min-h-[62px] min-w-0 flex-1 items-center gap-2 border-b border-[color:var(--line)] py-2 pr-4 group-last:border-b-0">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-medium">{food.name}</div>
          <div className="truncate text-[13px] text-[color:var(--ink-2)]">
            {food.brand ? `${food.brand}, ` : ''}
            {serving ? `${food.servingLabel ?? `${food.servingG} ${food.unit ?? 'g'}`}: ${serving.kcal} kcal` : `${food.per100.kcal} kcal / 100 ${food.unit ?? 'g'}`}
          </div>
        </div>
        {right}
      </div>
    </button>
  )
}

function SearchTab({ onPick }: { onPick: (f: Food) => void }) {
  const [q, setQ] = useState('')
  const [online, setOnline] = useState<SearchHit[] | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const saved = useLiveQuery(() => db.foods.orderBy('lastUsed').reverse().limit(200).toArray(), [])
  const favorites = (saved ?? []).filter((f) => f.favorite)
  const recent = (saved ?? []).slice(0, 12)

  const local = useMemo(() => {
    const nq = norm(q.trim())
    if (!nq) return []
    const pool = [...(saved ?? []), ...BASIC_FOODS, ...DISHES]
    const seen = new Set<string>()
    return pool.filter((f) => {
      if (seen.has(f.id)) return false
      seen.add(f.id)
      return norm(f.name).includes(nq) || norm(f.brand ?? '').includes(nq)
    }).slice(0, 25)
  }, [q, saved])

  // online search: debounced, only from 3 characters (Open Food Facts limits search requests)
  useEffect(() => {
    setOnline(null)
    setError(null)
    const term = q.trim()
    if (term.length < 3) return
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      setLoading(true)
      searchHits(term, ctrl.signal)
        .then(setOnline)
        .catch((e) => (e as Error).name !== 'AbortError' && setError(e instanceof OffError ? e.message : 'Die Online-Suche ist fehlgeschlagen.'))
        .finally(() => setLoading(false))
    }, 800)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [q])

  const list = (title: string, foods: Food[]) =>
    foods.length > 0 && (
      <Section title={title}>
        {foods.map((f) => <FoodRow key={f.id} food={f} onClick={() => onPick(f)} />)}
      </Section>
    )

  return (
    <>
      <div className="mx-4 mt-3 flex h-10 items-center gap-2 rounded-[11px] bg-[var(--fill)] px-3">
        <Search size={18} className="text-[color:var(--ink-3)]" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Lebensmittel oder Marke" inputMode="search" className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-[color:var(--ink-3)]" />
        {q && <button onClick={() => setQ('')} aria-label="Suche löschen" className="text-[color:var(--ink-3)]"><X size={18} /></button>}
      </div>
      {!q ? (
        <>
          {list('Favoriten', favorites)}
          {list('Zuletzt gegessen', recent)}
          {list('Grundnahrungsmittel', BASIC_FOODS)}
        </>
      ) : (
        <>
          {list('Gespeichert und Grundnahrungsmittel', local)}
          <Section title={<span className="flex items-center gap-2">Open Food Facts {loading && <Loader2 size={14} className="animate-spin" />}</span>} footer="Produkte aus der Schweiz zuerst (CH). Daten von Open Food Facts, einer freien Datenbank. Werte können Fehler enthalten.">
            {error && <p className="px-4 py-3 text-[15px] text-[color:var(--color-danger)]">{error}</p>}
            {online?.map((h) => (
              <button
                key={h.code}
                disabled={!!opening}
                onClick={async () => {
                  setOpening(h.code)
                  try {
                    const f = await fetchByBarcode(h.code)
                    if (f) onPick(f)
                    else toast('Für dieses Produkt fehlen die Nährwerte. Scanne es und fotografier die Tabelle.')
                  } catch {
                    toast('Das Produkt konnte nicht geladen werden.', 'error')
                  }
                  setOpening(null)
                }}
                className="group flex w-full items-center gap-3 pl-4 text-left active:bg-[var(--fill)]"
              >
                {h.image ? <img src={h.image} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-[8px] bg-white object-contain" /> : <span className="h-10 w-10 shrink-0 rounded-[8px] bg-[var(--fill)]" />}
                <span className="flex min-h-[56px] min-w-0 flex-1 items-center gap-2 border-b border-[color:var(--line)] py-2 pr-4 group-last:border-b-0">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px]">{h.name}</span>
                    <span className="block truncate text-[13px] text-[color:var(--ink-3)]">{[h.brand, h.quantity].filter(Boolean).join(', ')}</span>
                  </span>
                  {h.swiss && <span className="shrink-0 rounded-[5px] bg-[#ff453a] px-1.5 py-0.5 text-[11px] font-bold text-white">CH</span>}
                  {opening === h.code && <Loader2 size={16} className="shrink-0 animate-spin" />}
                </span>
              </button>
            ))}
            {online && online.length === 0 && <p className="px-4 py-3 text-[15px] text-[color:var(--ink-2)]">Nichts gefunden. Probier einen anderen Begriff oder scanne den Barcode.</p>}
            {!online && !error && <p className="px-4 py-3 text-[15px] text-[color:var(--ink-2)]">{q.trim().length < 3 ? 'Ab 3 Buchstaben wird auch online gesucht.' : 'Suche online …'}</p>}
          </Section>
        </>
      )}
    </>
  )
}

type Prefill = { barcode?: string; name?: string; brand?: string; photo?: boolean }

function BarcodeTab({ onPick, onCustom, initialCode }: { onPick: (f: Food) => void; onCustom: (p: Prefill) => void; initialCode?: string }) {
  const push = useNav((s) => s.push)
  const [scanning, setScanning] = useState(!initialCode)
  const [state, setState] = useState<{ code: string; status: 'loading' | 'notfound' | 'error'; msg?: string; name?: string; brand?: string } | null>(null)
  const handle = useCallback(
    async (code: string) => {
      setScanning(false)
      setState({ code, status: 'loading' })
      const cached = await db.foods.where('barcode').equals(code).first()
      try {
        const r = await lookupBarcode(code)
        if (r.kind === 'food') onPick(r.food)
        else if (r.kind === 'product') push({ name: 'product', product: r.product })
        else if (cached) onPick(cached)
        else setState({ code, status: 'notfound', name: r.kind === 'partial' ? r.name : undefined, brand: r.kind === 'partial' ? r.brand : undefined })
      } catch (e) {
        if (cached) onPick(cached)
        else setState({ code, status: 'error', msg: e instanceof OffError ? e.message : 'Abruf fehlgeschlagen.' })
      }
    },
    [onPick, push],
  )
  const started = useRef(false)
  useEffect(() => {
    if (initialCode && !started.current) {
      started.current = true
      void handle(initialCode)
    }
  }, [initialCode, handle])
  return (
    <>
      {scanning && <BarcodeScanner onCode={handle} onClose={() => setScanning(false)} />}
      <div className="mx-6 mt-10 text-center">
        {state?.status === 'loading' ? (
          <p className="flex items-center justify-center gap-2 text-[17px]"><Loader2 className="animate-spin" size={20} /> Suche {state.code} …</p>
        ) : state?.status === 'notfound' ? (
          <>
            <p className="text-[17px] font-semibold">{state.name ? `${state.name}: Nährwerte fehlen` : 'Produkt nicht gefunden'}</p>
            <p className="mt-1 text-[15px] text-[color:var(--ink-2)]">
              {state.name ? 'Das Produkt ist bekannt, aber ohne Nährwerte.' : `Barcode ${state.code} ist noch in keiner Datenbank.`} Fotografier die Nährwerttabelle, die KI liest die Werte ab. Danach kennt die App das Produkt beim nächsten Scan.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Button icon={Camera} onClick={() => onCustom({ barcode: state.code, name: state.name, brand: state.brand, photo: true })}>Nährwerte fotografieren</Button>
              <Button variant="tinted" onClick={() => onCustom({ barcode: state.code, name: state.name, brand: state.brand })}>Werte eintippen</Button>
            </div>
          </>
        ) : state?.status === 'error' ? (
          <p className="text-[15px] text-[color:var(--color-danger)]">{state.msg}</p>
        ) : null}
        {!scanning && <Button variant="tinted" className="mt-6" icon={Barcode} onClick={() => { setState(null); setScanning(true) }}>Erneut scannen</Button>}
      </div>
    </>
  )
}

export type PhotoItem = AiItem & { food?: Food; aiName: string }

type Row = AiItem & { base: number; count: number; on: boolean; aiName: string; food?: Food; auto?: boolean; suggest?: Food }

/** "2 ×" with − and +: several of the same thing (3 apples, 2 cups). Changes the amount, not the per-piece size. */
function CountChip({ count, onChange }: { count: number; onChange: (c: number) => void }) {
  const set = (c: number) => {
    haptic('light')
    onChange(Math.max(1, Math.min(20, c)))
  }
  return (
    <span className="flex items-center rounded-full bg-[var(--fill)] text-[12px] font-semibold">
      <button aria-label="Ein Stück weniger" disabled={count <= 1} onClick={() => set(count - 1)} className="press grid h-6 w-7 place-items-center disabled:opacity-30"><Minus size={13} strokeWidth={2.8} /></button>
      <span className="num min-w-[2.2rem] text-center">{count} Stk.</span>
      <button aria-label="Ein Stück mehr" onClick={() => set(count + 1)} className="press grid h-6 w-7 place-items-center"><Plus size={13} strokeWidth={2.8} /></button>
    </span>
  )
}

function AiItemsCard({ result, onAdd }: { result: AiResult; onAdd: (items: PhotoItem[]) => void }) {
  const settings = useSettings()
  // grams can be adjusted per item; nutrients scale with the amount
  const [rows, setRows] = useState<Row[]>(() => result.items.map((i) => ({ ...i, base: i.grams, count: i.count ?? 1, on: true, aiName: i.name })))
  const [scanFor, setScanFor] = useState<number | null>(null)
  const [looking, setLooking] = useState(false)
  const update = (k: number, patch: Partial<Row>) => setRows((rs) => rs.map((x, j) => (j === k ? { ...x, ...patch } : x)))

  // products you scanned before for the same thing: sure ones are used directly, others suggested
  useEffect(() => {
    let off = false
    void (async () => {
      const links = ((await db.settings.get('app')) as Settings | undefined)?.foodLinks
      const found = await Promise.all(result.items.map(async (i) => {
        const l = findLink(links, i.name)
        const food = l ? await db.foods.get(l.foodId) : undefined
        return { l, food }
      }))
      if (off) return
      setRows((rs) => rs.map((r, k) => {
        const { l, food } = found[k] ?? {}
        if (!l || !food) return r
        return isSure(l) ? { ...r, food, auto: true } : { ...r, suggest: food }
      }))
    })()
    return () => {
      off = true
    }
  }, [result])

  const link = async (k: number, food: Food) => {
    update(k, { food, auto: false, suggest: undefined })
    await rememberFood(food)
    const cur = (await db.settings.get('app')) as Settings | undefined
    await saveSettings({ foodLinks: remember(cur?.foodLinks, rows[k].aiName, food.id) })
    haptic('medium')
  }
  const unlink = async (k: number) => {
    const r = rows[k]
    update(k, { food: undefined, auto: false })
    // a wrong automatic match is forgotten
    if (r.auto) await saveSettings({ foodLinks: forget(settings.foodLinks, r.aiName) })
  }

  const onScanned = async (code: string) => {
    const k = scanFor
    setScanFor(null)
    if (k === null) return
    setLooking(true)
    try {
      const r = await lookupBarcode(code)
      if (r.kind === 'food') {
        await link(k, r.food)
        toast(`${r.food.name}: genaue Nährwerte übernommen`)
      } else if (r.kind === 'product') toast('Das ist kein Lebensmittel.')
      else toast('Produkt nicht gefunden, es bleibt bei der Schätzung.')
    } catch {
      const cached = await db.foods.where('barcode').equals(code).first()
      if (cached) await link(k, cached)
      else toast('Keine Verbindung, es bleibt bei der Schätzung.', 'error')
    }
    setLooking(false)
  }

  const scaled = rows.map((r) => {
    if (r.food) {
      const n = forAmount(r.food.per100, r.grams)
      return { ...r, name: r.food.name, kcal: Math.round(n.kcal), protein: Math.round(n.protein * 10) / 10, carbs: Math.round(n.carbs * 10) / 10, fat: Math.round(n.fat * 10) / 10 }
    }
    const f = r.grams / Math.max(1, r.base)
    return { ...r, kcal: Math.round(r.kcal * f), protein: Math.round(r.protein * f * 10) / 10, carbs: Math.round(r.carbs * f * 10) / 10, fat: Math.round(r.fat * f * 10) / 10 }
  })
  const total = sumEntries(scaled.filter((r) => r.on))
  return (
    <>
      <Section title={`Erkannt${result.confidence ? `, ${Math.round(result.confidence * 100)} % sicher` : ''}`} footer="Schätzung der KI. Scanne den Barcode einer Packung, dann gelten die genauen Werte. Die App merkt sich das fürs nächste Mal.">
        {scaled.map((r, k) => (
          <div key={k} className={cx('border-b border-[color:var(--line)] px-4 py-2.5 last:border-b-0', !r.on && 'opacity-45')}>
            <div className="flex items-center gap-3">
              <button aria-label={r.on ? 'Abwählen' : 'Auswählen'} onClick={() => update(k, { on: !r.on })} className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-full border-2', r.on ? 'border-[color:var(--color-sage)] bg-[var(--color-sage)] text-white' : 'border-[color:var(--ink-3)]')}>{r.on && <Check size={14} strokeWidth={3} />}</button>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[16px] font-medium">{r.count > 1 ? `${r.count} × ` : ''}{r.name}</div>
                <div className="num text-[13px] text-[color:var(--ink-2)]">{r.kcal} kcal, {fmt(r.protein)} g Protein</div>
              </div>
              <Stepper value={r.grams} step={r.grams >= 100 ? 10 : 5} min={5} max={2000} format={(v) => `${v} g`} onChange={(v) => update(k, { grams: v })} />
            </div>
            <div className="ml-9 mt-1.5 flex flex-wrap items-center gap-1.5">
              <CountChip count={r.count} onChange={(c) => update(k, { count: c, grams: Math.max(1, Math.round((r.grams / r.count) * c)) })} />
              {r.food ? (
                <span className="flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--color-sage)_16%,transparent)] py-1 pl-2.5 pr-1 text-[12px] font-semibold text-[color:var(--color-sage)]">
                  <Check size={13} strokeWidth={3} />{r.auto ? 'Dein Produkt, automatisch' : 'Genaue Werte vom Barcode'}
                  <button aria-label="Zurück zur Schätzung" onClick={() => void unlink(k)} className="grid h-5 w-5 place-items-center rounded-full bg-black/10"><X size={12} /></button>
                </span>
              ) : (
                <>
                  <button onClick={() => setScanFor(k)} className="press flex items-center gap-1 rounded-full bg-[var(--fill)] px-2.5 py-1 text-[12px] font-semibold text-[color:var(--accent)]"><Barcode size={13} /> Barcode scannen</button>
                  {r.suggest && (
                    <button onClick={() => void link(k, r.suggest!)} className="press max-w-[14rem] truncate rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] px-2.5 py-1 text-[12px] font-semibold text-[color:var(--accent)]">Wie letztes Mal: {r.suggest.name}?</button>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </Section>
      <div className="mx-4 mt-3">
        <Button className="w-full" icon={looking ? Loader2 : Plus} disabled={looking || !scaled.some((r) => r.on)} onClick={() => onAdd(scaled.filter((r) => r.on).map((r) => ({ name: r.count > 1 ? `${r.count} × ${r.name}` : r.name, grams: r.grams, kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat, food: r.food, aiName: r.aiName })))}>
          {fmt(total.kcal)} kcal eintragen
        </Button>
      </div>
      {scanFor !== null && <BarcodeScanner onCode={(c) => void onScanned(c)} onClose={() => setScanFor(null)} />}
    </>
  )
}

function PhotoTab({ onPick, onAddItems }: { onPick: (f: Food) => void; onAddItems: (items: PhotoItem[]) => void }) {
  const push = useNav((s) => s.push)
  const key = effectiveKey(useSetting((x) => x.openrouterKey))
  const camRef = useRef<HTMLInputElement>(null)
  const libRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [guesses, setGuesses] = useState<Guess[] | null>(null)
  const [ai, setAi] = useState<AiResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!key) preloadFoodModel()
  }, [key])
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview])

  const onDevice = async (bmp: ImageBitmap) => {
    setBusy('Erkenne Gericht auf dem Handy …')
    setGuesses(await recognizeFood(bmp))
  }

  const onFile = async (file?: File) => {
    if (!file) return
    setPreview(URL.createObjectURL(file))
    setGuesses(null)
    setAi(null)
    setError(null)
    try {
      const bmp = await fileToBitmap(file)
      if (key) {
        setBusy('Die KI analysiert dein Essen … (ca. 10 Sek.)')
        try {
          const r = await analyzeFoodPhoto(toDataUrl(bmp), key)
          if (r.items.length) setAi(r)
          else setError('Die KI hat kein Essen erkannt. Versuch es mit einem Foto von oben.')
        } catch (e) {
          setError(`${e instanceof AiError ? e.message : 'Die KI ist nicht erreichbar.'} Hier die Erkennung auf dem Handy:`)
          await onDevice(bmp)
        }
      } else await onDevice(bmp)
    } catch {
      setError('Die Erkennung konnte nicht geladen werden. Beim ersten Mal braucht es Internet.')
    } finally {
      setBusy(null)
    }
  }
  const unsure = guesses && guesses[0].p < 0.35
  return (
    <>
      <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      <input ref={libRef} type="file" accept="image/*" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      {preview ? (
        <div className="mx-4 mt-3 overflow-hidden rounded-[20px] bg-black">
          <img src={preview} alt="Dein Foto" className="max-h-72 w-full object-cover" />
        </div>
      ) : (
        <div className="mx-6 mt-8 text-center">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-[24px] bg-[color-mix(in_srgb,var(--color-sky)_16%,transparent)] text-[color:var(--color-sky)]"><Sparkles size={36} /></div>
          <p className="mt-4 text-[17px] font-semibold">Essen fotografieren</p>
          <p className="mt-1 text-[15px] text-[color:var(--ink-2)]">
            {key ? 'Die KI erkennt alle Komponenten auf dem Teller und schätzt die Mengen. Am besten von schräg oben fotografieren.' : 'Die Erkennung läuft auf deinem Handy und kennt rund 100 Gerichte. Für genauere Ergebnisse kannst du eine kostenlose KI verbinden.'}
          </p>
          {!key && <Button size="sm" variant="tinted" className="mt-3" onClick={() => push({ name: 'nutritionGoals' })}>KI verbinden</Button>}
        </div>
      )}
      <div className="mx-4 mt-4 grid grid-cols-2 gap-2.5">
        <Button icon={Camera} onClick={() => camRef.current?.click()}>Foto machen</Button>
        <Button variant="tinted" icon={ImagePlus} onClick={() => libRef.current?.click()}>Aus Fotos</Button>
      </div>
      {busy && <p className="mt-5 flex items-center justify-center gap-2 text-[15px] text-[color:var(--ink-2)]"><Loader2 className="animate-spin" size={18} /> {busy}</p>}
      {error && <p className="mx-6 mt-5 text-center text-[15px] text-[color:var(--color-danger)]">{error}</p>}
      {ai && <AiItemsCard key={preview ?? ''} result={ai} onAdd={onAddItems} />}
      {guesses && (
        <Section title={unsure ? 'Nicht sicher, welches passt?' : 'Erkannt'} footer="Schätzung. Prüfe die Menge auf der nächsten Seite. Findest du dein Gericht nicht, nutze die Suche.">
          {guesses.map((g) => (
            <FoodRow key={g.food.id} food={g.food} onClick={() => onPick(g.food)} right={<span className="num shrink-0 text-[14px] font-semibold text-[color:var(--ink-2)]">{Math.round(g.p * 100)} %</span>} />
          ))}
        </Section>
      )}
    </>
  )
}

function QuickTab({ onAdd, onCustom }: { onAdd: (f: Food) => void; onCustom: () => void }) {
  const [name, setName] = useState('')
  const [v, setV] = useState({ kcal: '', protein: '', carbs: '', fat: '' })
  const n = (s: string) => Math.max(0, parseFloat(s.replace(',', '.')) || 0)
  const macroKcal = kcalFromMacros(n(v.protein), n(v.carbs), n(v.fat))
  const kcal = v.kcal ? n(v.kcal) : macroKcal
  return (
    <>
      <p className="mx-6 mt-3 text-[15px] text-[color:var(--ink-2)]">Für Restaurantessen oder wenn du die Werte schon kennst. Kalorien werden aus den Makros berechnet, wenn du sie leer lässt.</p>
      <Section>
        <TextField label="Name" value={name} onChange={setName} placeholder="z.B. Mittagsmenü" />
        <TextField label="Kalorien" value={v.kcal} onChange={(x) => setV({ ...v, kcal: x })} placeholder={macroKcal ? String(macroKcal) : '0'} inputMode="decimal" suffix="kcal" />
        <TextField label="Protein" value={v.protein} onChange={(x) => setV({ ...v, protein: x })} placeholder="0" inputMode="decimal" suffix="g" />
        <TextField label="Kohlenh." value={v.carbs} onChange={(x) => setV({ ...v, carbs: x })} placeholder="0" inputMode="decimal" suffix="g" />
        <TextField label="Fett" value={v.fat} onChange={(x) => setV({ ...v, fat: x })} placeholder="0" inputMode="decimal" suffix="g" />
      </Section>
      <div className="mx-4 mt-4 space-y-2">
        <Button className="w-full" icon={Zap} disabled={kcal <= 0} onClick={() => onAdd({ id: `quick:${uid()}`, name: name.trim() || 'Schnelleintrag', per100: { kcal, protein: n(v.protein), carbs: n(v.carbs), fat: n(v.fat) }, source: 'quick' })}>
          Eintragen
        </Button>
        <Button className="w-full" variant="plain" onClick={onCustom}>Eigenes Lebensmittel mit Werten pro 100 g anlegen</Button>
      </div>
    </>
  )
}

function CustomFoodSheet({ open, prefill, onClose, onSaved }: { open: boolean; prefill?: Prefill; onClose: () => void; onSaved: (f: Food) => void }) {
  const barcode = prefill?.barcode
  const settings = useSettings()
  const [f, setF] = useState({ name: '', brand: '', kcal: '', protein: '', carbs: '', fat: '', sugar: '', salt: '', serving: '' })
  const [reading, setReading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const n = (s: string) => Math.max(0, parseFloat(s.replace(',', '.')) || 0)
  const valid = f.name.trim() && n(f.kcal) > 0
  const key = effectiveKey(settings.openrouterKey)
  useEffect(() => {
    if (!open) return
    setF((x) => ({ ...x, name: prefill?.name ?? x.name, brand: prefill?.brand ?? x.brand }))
    // "Nährwerte fotografieren": open the camera right away
    if (prefill?.photo && key) setTimeout(() => fileRef.current?.click(), 350)
  }, [open, prefill, key])
  const readLabel = async (file: File) => {
    if (!key) return
    setReading(true)
    try {
      const bmp = await fileToBitmap(file)
      const r = await readNutritionLabel(toDataUrl(bmp, 1024), key)
      const s = (v?: number) => (v === undefined ? '' : String(Math.round(v * 10) / 10))
      setF((x) => ({ ...x, name: x.name || r.name || '', brand: x.brand || r.brand || '', kcal: s(r.kcal), protein: s(r.protein), carbs: s(r.carbs), fat: s(r.fat), sugar: s(r.sugar), salt: s(r.salt) }))
      toast('Werte abgelesen. Bitte kurz kontrollieren.')
    } catch (e) {
      toast(e instanceof AiError ? e.message : 'Die Tabelle konnte nicht gelesen werden. Gut ausleuchten und gerade fotografieren.', 'error')
    }
    setReading(false)
  }
  return (
    <Sheet open={open} onClose={onClose} title="Eigenes Lebensmittel">
      <p className="mx-6 text-center text-[14px] text-[color:var(--ink-2)]">Werte pro 100 g, wie auf der Verpackung.{barcode ? ` Barcode ${barcode}.` : ''}</p>
      {key && (
        <div className="mx-4 mt-3">
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void readLabel(file) }} />
          <Button variant="tinted" className="w-full" icon={reading ? Loader2 : Camera} disabled={reading} onClick={() => fileRef.current?.click()}>{reading ? 'KI liest die Tabelle …' : 'Nährwerttabelle fotografieren'}</Button>
        </div>
      )}
      <Section>
        <TextField label="Name" value={f.name} onChange={(x) => setF({ ...f, name: x })} />
        <TextField label="Marke" value={f.brand} onChange={(x) => setF({ ...f, brand: x })} placeholder="Optional" />
        <TextField label="Portion" value={f.serving} onChange={(x) => setF({ ...f, serving: x })} placeholder="Optional" inputMode="decimal" suffix="g" />
      </Section>
      <Section title="Pro 100 g">
        {(['kcal', 'protein', 'carbs', 'fat', 'sugar', 'salt'] as const).map((k) => (
          <TextField key={k} label={{ kcal: 'Kalorien', protein: 'Protein', carbs: 'Kohlenh.', fat: 'Fett', sugar: 'Zucker', salt: 'Salz' }[k]} value={f[k]} onChange={(x) => setF({ ...f, [k]: x })} inputMode="decimal" suffix={k === 'kcal' ? 'kcal' : 'g'} placeholder="0" />
        ))}
      </Section>
      <div className="mx-4 mt-4">
        <Button
          className="w-full"
          disabled={!valid}
          onClick={async () => {
            const food: Food = {
              id: barcode ? `off:${barcode}` : `custom:${uid()}`,
              name: f.name.trim(),
              brand: f.brand.trim() || undefined,
              barcode,
              per100: { kcal: n(f.kcal), protein: n(f.protein), carbs: n(f.carbs), fat: n(f.fat), sugar: f.sugar ? n(f.sugar) : undefined, salt: f.salt ? n(f.salt) : undefined },
              servingG: f.serving ? n(f.serving) : undefined,
              source: 'custom',
            }
            await rememberFood(food)
            onSaved(food)
          }}
        >
          Speichern
        </Button>
      </div>
    </Sheet>
  )
}

export function AddFoodScreen({ meal, date, mode = 'search', code }: { meal: Meal; date: string; mode?: 'search' | 'barcode' | 'photo' | 'quick'; code?: string }) {
  const push = useNav((s) => s.push)
  const popToRoot = useNav((s) => s.popToRoot)
  const [tab, setTab] = useState(mode)
  const [custom, setCustom] = useState<Prefill | null>(null)
  const pick = useCallback((food: Food) => push({ name: 'food', food, meal, date }), [push, meal, date])
  const label = MEALS.find((m) => m.id === meal)!.label
  return (
    <Screen title={label} back="Ernährung">
      <div className="mx-4">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'search', label: 'Suchen' }, { value: 'barcode', label: 'Barcode' }, { value: 'photo', label: 'Foto' }, { value: 'quick', label: 'Schnell' }]} />
      </div>
      {tab === 'search' && <SearchTab onPick={pick} />}
      {tab === 'barcode' && <BarcodeTab onPick={pick} onCustom={setCustom} initialCode={code} />}
      {tab === 'photo' && (
        <PhotoTab
          onPick={pick}
          onAddItems={async (items) => {
            for (const i of items) {
              if (i.food) {
                await rememberFood(i.food)
                await db.foodLog.put(makeEntry(i.food, i.grams, meal, date))
                continue
              }
              const f = 100 / Math.max(1, i.grams)
              const food: Food = { id: `ai:${uid()}`, name: i.name, per100: { kcal: Math.round(i.kcal * f), protein: i.protein * f, carbs: i.carbs * f, fat: i.fat * f }, source: 'quick' }
              await db.foodLog.put(makeEntry(food, i.grams, meal, date))
            }
            toast(`${items.length} ${items.length === 1 ? 'Eintrag' : 'Einträge'} hinzugefügt`)
            popToRoot()
          }}
        />
      )}
      {tab === 'quick' && (
        <QuickTab
          onCustom={() => setCustom({})}
          onAdd={async (f) => {
            await db.foodLog.put(makeEntry(f, 100, meal, date))
            toast('Eingetragen')
            popToRoot()
          }}
        />
      )}
      <CustomFoodSheet open={!!custom} prefill={custom ?? undefined} onClose={() => setCustom(null)} onSaved={(f) => { setCustom(null); pick(f) }} />
    </Screen>
  )
}

// ---------------------------------------------------------------------------
// Food detail: amount, nutrients, health card
// ---------------------------------------------------------------------------
const NUTRI_COLORS: Record<string, string> = { a: '#038141', b: '#85bb2f', c: '#fecb02', d: '#ee8100', e: '#e63e11' }

function HealthCard({ food }: { food: Food }) {
  const h = healthReport(food)
  const [showIngr, setShowIngr] = useState(false)
  return (
    <Section title="Gesundheits-Check" footer={food.source === 'off' ? 'Eigene Bewertung aus Nutri-Score, Verarbeitungsgrad (NOVA), Nährwerten und Zusatzstoffen. Daten: Open Food Facts.' : 'Grobe Schätzung aus den Nährwerten.'}>
      <div className="flex items-center gap-4 px-4 py-4">
        <div className="relative grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(${h.color} ${h.score * 3.6}deg, var(--fill) 0)` }}>
          <div className="grid h-[58px] w-[58px] place-items-center rounded-full bg-[var(--surface)]">
            <span className="num text-[22px] font-bold">{h.score}</span>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[20px] font-bold" style={{ color: h.color }}>{h.label}</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {food.nutriScore && (
              <span className="flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[13px] font-bold text-white" style={{ background: NUTRI_COLORS[food.nutriScore] }}>Nutri-Score {food.nutriScore.toUpperCase()}</span>
            )}
            {food.nova && <span className="rounded-[6px] bg-[var(--fill)] px-2 py-0.5 text-[13px] font-semibold">NOVA {food.nova}</span>}
          </div>
        </div>
      </div>
      <div className="border-t border-[color:var(--line)] px-4 py-3">
        <div className="text-[13px] font-semibold text-[color:var(--ink-3)]">Wie oft essen?</div>
        <div className="mt-0.5 text-[17px] font-bold" style={{ color: h.color }}>{h.advice.title}</div>
        <div className="mt-2 flex gap-1">
          {[...FREQUENCY].reverse().map((b, i) => {
            const active = FREQUENCY.length - 1 - i === h.advice.step
            return (
              <div key={b.short} className="flex-1">
                <div className="h-1.5 rounded-full transition-colors" style={{ background: active ? h.color : 'var(--fill)' }} />
                <div className={`mt-1 text-center text-[11px] ${active ? 'font-semibold text-[color:var(--ink)]' : 'text-[color:var(--ink-3)]'}`}>{b.short}</div>
              </div>
            )
          })}
        </div>
        <p className="mt-2 text-[14px] leading-snug text-[color:var(--ink-2)]">{h.advice.text}</p>
        {h.advice.tip && <p className="mt-1.5 text-[14px] leading-snug text-[color:var(--ink-2)]">{h.advice.tip}</p>}
      </div>
      {(h.good.length > 0 || h.bad.length > 0) && (
        <div className="space-y-1.5 border-t border-[color:var(--line)] px-4 py-3 text-[15px]">
          {h.good.map((g) => <div key={g} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#30b35a]" />{g}</div>)}
          {h.bad.map((b) => <div key={b} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#ff453a]" />{b}</div>)}
        </div>
      )}
      {h.controversial.length > 0 && (
        <div className="border-t border-[color:var(--line)] px-4 py-3">
          <div className="mb-1 flex items-center gap-1.5 text-[14px] font-semibold"><AlertTriangle size={16} className="text-[color:var(--color-sun)]" /> Umstrittene Zusatzstoffe</div>
          {h.controversial.map((c) => <div key={c.code} className="text-[14px] text-[color:var(--ink-2)]">{c.code}: {c.name}</div>)}
        </div>
      )}
      {food.allergens && food.allergens.length > 0 && (
        <div className="border-t border-[color:var(--line)] px-4 py-3 text-[14px]"><span className="font-semibold">Allergene: </span>{food.allergens.join(', ')}</div>
      )}
      {food.ingredients && (
        <button onClick={() => setShowIngr(!showIngr)} className="block w-full border-t border-[color:var(--line)] px-4 py-3 text-left text-[14px]">
          <span className="font-semibold text-[color:var(--accent)]">{showIngr ? 'Zutaten ausblenden' : 'Zutaten anzeigen'}</span>
          {showIngr && <p className="mt-1.5 text-[color:var(--ink-2)]">{food.ingredients}</p>}
        </button>
      )}
    </Section>
  )
}

/** "Stück", "Tasse", "Portion (30 g)" from a food's portion label, if it has a portion. */
export function portionName(food: Food): string | undefined {
  if (!food.servingG) return undefined
  const l = (food.servingLabel ?? '').trim()
  // "1 Stück" → "1 Stück"; OFF labels like "30 g" or "1 bar (40 g)" → "1 Portion"
  if (!l || /^\d+([.,]\d+)?\s*(g|ml)$/i.test(l)) return '1 Portion'
  return l
}

export function FoodScreen({ food, meal: initialMeal, date, entryId, grams: initialGrams }: { food: Food; meal: Meal; date: string; entryId?: string; grams?: number }) {
  const popToRoot = useNav((s) => s.popToRoot)
  const stored = useLiveQuery(() => db.foods.get(food.id), [food.id])
  const fav = !!stored?.favorite
  const [grams, setGrams] = useState(initialGrams ?? food.servingG ?? 100)
  const [meal, setMeal] = useState(initialMeal)
  const n = forAmount(food.per100, grams)
  const unit = food.unit ?? 'g'
  const presets = [...new Set([food.servingG, 50, 100, 150, 200].filter((x): x is number => !!x))].slice(0, 4)
  // "3 × 1 Stück": pieces, cups, bottles. Only when the food has a known portion.
  const piece = portionName(food)
  const count = food.servingG ? Math.max(1, Math.round(grams / food.servingG)) : 0

  const add = async () => {
    await rememberFood(food)
    const entry = makeEntry(food, grams, meal, date)
    await db.foodLog.put(entryId ? { ...entry, id: entryId } : entry)
    toast(entryId ? 'Gespeichert' : `Zu ${MEALS.find((m) => m.id === meal)!.label} hinzugefügt`)
    popToRoot()
  }
  const toggleFav = async () => {
    await rememberFood(food)
    await db.foods.update(food.id, { favorite: fav ? 0 : 1 })
  }

  return (
    <Screen title={food.name} back right={<button aria-label={fav ? 'Favorit entfernen' : 'Als Favorit merken'} onClick={toggleFav} className="press p-2 text-[color:var(--color-danger)]"><Heart size={22} className={fav ? 'fill-current' : ''} /></button>}>
      {(food.brand || food.image) && (
        <div className="mx-5 -mt-1 flex items-center gap-3">
          {food.image && <img src={food.image} alt="" className="h-16 w-16 rounded-[12px] bg-white object-contain" />}
          {food.brand && <span className="text-[15px] text-[color:var(--ink-2)]">{food.brand}</span>}
        </div>
      )}

      <section className="mx-4 mt-4 rounded-[22px] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)]">
        <div className="flex items-end justify-between">
          <div>
            <div className="num text-[44px] font-bold leading-none">{fmt(n.kcal)}</div>
            <div className="mt-1 text-[14px] text-[color:var(--ink-2)]">kcal in {fmt(grams)} {unit}</div>
          </div>
          <Stepper value={grams} step={grams >= 100 ? 10 : 5} min={1} max={5000} format={(v) => `${v} ${unit}`} onChange={setGrams} />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button key={p} onClick={() => setGrams(p)} className={cx('press h-8 rounded-full px-3 text-[14px] font-medium', grams === p ? 'bg-[var(--ink)] text-[color:var(--bg)]' : 'bg-[var(--fill)]')}>
              {p === food.servingG ? food.servingLabel ?? `Portion (${p} ${unit})` : `${p} ${unit}`}
            </button>
          ))}
        </div>
        {piece && food.servingG && (
          <div className="mt-3 flex items-center justify-between rounded-[14px] bg-[var(--fill)] py-1.5 pl-3.5 pr-1.5">
            <div className="min-w-0">
              <div className="text-[15px] font-semibold">Anzahl</div>
              <div className="num truncate text-[12px] text-[color:var(--ink-2)]">{piece} = {fmt(food.servingG)} {unit}</div>
            </div>
            <Stepper value={count} min={1} max={30} format={(v) => `${v} ×`} onChange={(v) => setGrams(Math.round(v * food.servingG!))} />
          </div>
        )}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {MACROS.map((m) => (
            <div key={m.key} className="rounded-[14px] p-3" style={{ background: `color-mix(in srgb, ${m.color} 12%, transparent)` }}>
              <div className="text-[12px] font-semibold" style={{ color: m.color }}>{m.label}</div>
              <div className="num text-[20px] font-bold">{fmt(n[m.key], 1)} g</div>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-4 mt-4">
        <Segmented value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m.id, label: m.label.replace('Mittagessen', 'Mittag').replace('Abendessen', 'Abend') }))} />
      </div>
      <div className="mx-4 mt-3">
        <Button className="w-full" icon={entryId ? undefined : Plus} onClick={add}>{entryId ? 'Speichern' : `Zu ${MEALS.find((m) => m.id === meal)!.label} hinzufügen`}</Button>
      </div>

      {food.source !== 'quick' && food.source !== 'dish' && <HealthCard food={food} />}
      {food.source === 'off' && food.barcode && <AlternativesCard key={food.id} food={food} meal={meal} date={date} />}

      <Section title={`Pro 100 ${unit}`}>
        <Row title="Kalorien" value={`${fmt(food.per100.kcal)} kcal`} />
        <Row title="Protein" value={`${fmt(food.per100.protein, 1)} g`} />
        <Row title="Kohlenhydrate" value={`${fmt(food.per100.carbs, 1)} g`} />
        {food.per100.sugar !== undefined && <Row title="davon Zucker" value={`${fmt(food.per100.sugar, 1)} g`} />}
        <Row title="Fett" value={`${fmt(food.per100.fat, 1)} g`} />
        {food.per100.satFat !== undefined && <Row title="davon gesättigt" value={`${fmt(food.per100.satFat, 1)} g`} />}
        {food.per100.fiber !== undefined && <Row title="Ballaststoffe" value={`${fmt(food.per100.fiber, 1)} g`} />}
        {food.per100.salt !== undefined && <Row title="Salz" value={`${fmt(food.per100.salt, 2)} g`} />}
      </Section>
      {food.source === 'dish' && <p className="mx-6 mt-3 text-[13px] text-[color:var(--ink-3)]">Durchschnittswerte für dieses Gericht. Je nach Rezept und Portion kann es deutlich abweichen.</p>}
    </Screen>
  )
}

// ---------------------------------------------------------------------------
export function NutritionGoalsScreen() {
  const s = useSettings()
  const profile = useProfile()
  const t = useTargets()
  const kcalMacros = kcalFromMacros(t.protein, t.carbs, t.fat)
  const pct = s.cyclePct ?? 10
  const train = dayTargets(t, 'training', pct)
  const rest = dayTargets(t, 'rest', pct)
  return (
    <Screen title="Ziele" back="Ernährung">
      <CoachCard />
      <Section footer={`Aus den Makros ergeben sich ${fmt(kcalMacros)} kcal.${s.targetsMode === 'manual' ? ' Du hast die Ziele selbst festgelegt, sie passen sich nicht mehr automatisch an.' : ''}`}>
        <div className="flex items-center justify-between px-4 py-2.5"><span>Kalorien</span><Stepper value={t.kcal} step={50} min={1000} max={6000} format={(v) => `${v}`} onChange={(v) => saveSettings({ kcalTarget: v, targetsMode: 'manual' })} /></div>
        <div className="flex items-center justify-between px-4 py-2.5"><span>Protein</span><Stepper value={t.protein} step={5} min={20} max={400} format={(v) => `${v} g`} onChange={(v) => saveSettings({ proteinTarget: v, targetsMode: 'manual' })} /></div>
        <div className="flex items-center justify-between px-4 py-2.5"><span>Kohlenhydrate</span><Stepper value={t.carbs} step={10} min={0} max={800} format={(v) => `${v} g`} onChange={(v) => saveSettings({ carbsTarget: v, targetsMode: 'manual' })} /></div>
        <div className="flex items-center justify-between px-4 py-2.5"><span>Fett</span><Stepper value={t.fat} step={5} min={10} max={300} format={(v) => `${v} g`} onChange={(v) => saveSettings({ fatTarget: v, targetsMode: 'manual' })} /></div>
      </Section>
      <Section title="Trainings- und Ruhetage" footer={s.dayCycling === false ? 'Jeden Tag gilt dasselbe Ziel.' : `An Trainingstagen ${fmt(train.kcal)} kcal (${fmt(train.carbs)} g Kohlenhydrate), an Ruhetagen ${fmt(rest.kcal)} kcal (${fmt(rest.carbs)} g). Protein und Fett bleiben gleich. Ein Tag zählt als Trainingstag, sobald du ein Training machst. Im Tagebuch kannst du es pro Tag ändern.`}>
        <Row title="An Training anpassen" right={<Toggle label="An Training anpassen" checked={s.dayCycling !== false} onChange={(v) => saveSettings({ dayCycling: v })} />} />
        {s.dayCycling !== false && (
          <div className="flex items-center justify-between px-4 py-2.5"><span>Unterschied</span><Stepper value={pct} step={5} min={5} max={25} format={(v) => `±${v} %`} onChange={(v) => saveSettings({ cyclePct: v })} /></div>
        )}
      </Section>
      <Section>
        <div className="flex items-center justify-between px-4 py-2.5"><span>Wasser</span><Stepper value={s.waterGoalMl} step={250} min={1000} max={6000} format={(v) => `${fmt(v / 1000, 2)} l`} onChange={(v) => saveSettings({ waterGoalMl: v })} /></div>
      </Section>
      <Section title="Foto-KI" footer={s.openrouterKey ? 'Eigener Key aktiv. Fotos werden zur Analyse an OpenRouter geschickt. Der Key bleibt nur auf diesem Gerät gespeichert.' : SHARED_KEY ? 'Die Foto-KI ist bereits eingerichtet und für alle aktiv. Optional kannst du einen eigenen Key eintragen, dann hast du dein eigenes Tageslimit.' : 'Kostenlos: Erstelle auf openrouter.ai einen Account (nur E-Mail), erzeuge unter „Keys“ einen Key und füge ihn hier ein. Ohne Key läuft die einfachere Erkennung auf dem Handy.'}>
        <TextField label="API-Key" type="password" value={s.openrouterKey ?? ''} onChange={(v) => saveSettings({ openrouterKey: v.trim() || undefined })} placeholder={SHARED_KEY ? 'Optional' : 'sk-or-…'} />
      </Section>
      {profile && (
        <Section footer="Berechnet aus Grösse, Gewicht, Alter, Aktivität und Ziel.">
          <Row
            title={<span className="text-[color:var(--accent)]">Aus Profil neu berechnen</span>}
            onClick={() => {
              const m = macroTargets(profile)
              void saveSettings({ kcalTarget: m.kcal, proteinTarget: m.protein, carbsTarget: m.carbs, fatTarget: m.fat, targetsMode: 'auto' })
            }}
          />
        </Section>
      )}
    </Screen>
  )
}

// ---------------------------------------------------------------------------
// Adaptive targets
// ---------------------------------------------------------------------------
/** Runs the nutrition coach once a day (and when your profile changes) and keeps the targets fitting. */
export function TargetsSync() {
  const profile = useProfile()
  const s = useSettings()
  const busy = useRef(false)
  const key = profile ? `${todayKey()}|${profile.weightKg}|${profile.goal}|${profile.activity}|${profile.heightCm}|${profile.birthYear}|${profile.sex}` : ''
  useEffect(() => {
    if (!profile || busy.current || s.targetsMode === 'manual') return
    if (localStorage.getItem('forge.coachKey') === key) return
    busy.current = true
    void (async () => {
      try {
        const today = todayKey()
        const from = shiftDate(today, -30)
        const log = await db.foodLog.where('date').between(from, today, true, false).toArray()
        const intake = new Map<string, number>()
        for (const e of log) intake.set(e.date, (intake.get(e.date) ?? 0) + e.kcal)
        const weights = await db.weights.where('date').aboveOrEqual(shiftDate(today, -34)).toArray()
        const r = coach(profile, intake, weights, today)
        const cur = await getSettings()
        const before = cur.kcalTarget
        await saveSettings({
          kcalTarget: r.targets.kcal, proteinTarget: r.targets.protein, carbsTarget: r.targets.carbs, fatTarget: r.targets.fat,
          coach: { date: today, expenditure: r.expenditure, formula: r.formula, source: r.source, loggedDays: r.loggedDays, avgIntake: r.avgIntake, trendPerWeek: r.trendPerWeek },
        })
        localStorage.setItem('forge.coachKey', key)
        if (before && Math.abs(before - r.targets.kcal) >= 80) toast(`Neues Kalorienziel: ${fmt(r.targets.kcal)} kcal, ${r.targets.protein} g Protein. ${r.source === 'formula' ? 'Angepasst an dein Profil.' : 'Angepasst an deinen echten Verbrauch.'}`)
      } finally {
        busy.current = false
      }
    })()
  }, [key, profile, s.targetsMode])
  return null
}

/** What the coach knows: your real expenditure and weight trend. */
function CoachCard() {
  const s = useSettings()
  const profile = useProfile()
  const c = s.coach
  const auto = s.targetsMode !== 'manual'
  const goalWeek = profile ? { fatloss: '−0,5 bis −0,8 kg', muscle: '+0,1 bis +0,3 kg', strength: '+0 bis +0,2 kg', fitness: 'etwa ±0', endurance: 'etwa ±0' }[profile.goal] : ''
  return (
    <>
      <Section footer={auto ? 'Forge passt deine Ziele selbst an: an Gewicht, Ziel und Aktivität, und sobald du etwa zwei Wochen isst und dich wiegst, an deinen echten Verbrauch.' : 'Aus: deine eigenen Ziele bleiben, wie sie sind.'}>
        <Row title="Automatisch anpassen" right={<Toggle label="Automatisch anpassen" checked={auto} onChange={(v) => { localStorage.removeItem('forge.coachKey'); void saveSettings({ targetsMode: v ? 'auto' : 'manual' }) }} />} />
      </Section>
      {c && auto && (
        <section className="mx-4 mt-4 rounded-[18px] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]">
          <div className="text-[13px] font-medium text-[color:var(--ink-2)]">Dein Verbrauch</div>
          <div className="num mt-0.5 text-[28px] font-bold leading-tight">{fmt(c.expenditure)} <span className="text-[15px] font-semibold text-[color:var(--ink-3)]">kcal pro Tag</span></div>
          <p className="mt-1 text-[14px] text-[color:var(--ink-2)]">
            {c.source === 'formula'
              ? `Geschätzt aus deinem Profil. Trage an mindestens 10 Tagen dein Essen ein und wiege dich 2–3 Mal pro Woche, dann lernt Forge deinen echten Verbrauch (bisher ${c.loggedDays} Tage).`
              : `Aus ${c.loggedDays} Tagen Essen und deinem Gewichtsverlauf${c.source === 'mixed' ? ', zusammen mit der Formel' : ''}. Die Formel allein hätte ${fmt(c.formula)} kcal gesagt.`}
          </p>
          {c.trendPerWeek !== undefined && (
            <div className="mt-3 flex items-center justify-between rounded-[12px] bg-[var(--fill)] px-3 py-2 text-[14px]">
              <span>Gewicht pro Woche</span>
              <span className="num font-semibold">{c.trendPerWeek > 0 ? '+' : c.trendPerWeek < 0 ? '−' : '±'}{fmt(Math.abs(c.trendPerWeek), 2)} kg <span className="font-normal text-[color:var(--ink-3)]">Ziel {goalWeek}</span></span>
            </div>
          )}
        </section>
      )}
    </>
  )
}
