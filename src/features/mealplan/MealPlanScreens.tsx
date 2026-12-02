import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Check, ChevronLeft, ChevronRight, Clock, Copy, NotebookPen, Pencil, Plus, Search, Share2, ShoppingCart, Sparkles, Trash2, Wand2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNav } from '@/app/nav'
import { db } from '@/db/db'
import { CATEGORY_DE, INGREDIENTS, RECIPES, TAG_DE, ingredient } from '@/data/recipes'
import { STAPLES, chf, estimatePrice } from '@/data/prices'
import { BASIC_FOODS } from '@/data/foods'
import { todayKey, uid } from '@/lib/id'
import type { Ingredient, Meal, PlanItem, Recipe, RecipeTag, ShopCategory, ShoppingItem } from '@/lib/types'
import { MEALS, fmt, makeEntry, mealForTime } from '@/features/nutrition/nutrients'
import { useTargets } from '@/features/nutrition/NutritionScreens'
import { startOfWeek } from '@/features/today/TodayScreen'
import { Button, Chip, Empty, Row, Screen, Section, Sheet, Stepper, TextField, Toggle, cx } from '@/ui'
import { toast, undoable } from '@/ui/feedback'
import { dayTotals, formatAmount, generateWeekPlan, isoWeek, perServing, recipeAsFood, servingGrams, shoppingFromPlan, weekDates } from './planning'

export function useRecipes() {
  const custom = useLiveQuery(() => db.recipes.toArray(), [])
  return useMemo(() => {
    const list = [...(custom ?? []), ...RECIPES]
    return { list, byId: new Map(list.map((r) => [r.id, r])) }
  }, [custom])
}

const mealLabel = (m: Meal) => MEALS.find((x) => x.id === m)!.label
const shortMeal = (m: Meal) => mealLabel(m).replace('Mittagessen', 'Mittag').replace('Abendessen', 'Abend')

async function logRecipe(r: Recipe, servings: number, meal: Meal, date: string) {
  await db.foodLog.put(makeEntry(recipeAsFood(r), Math.round(servingGrams(r) * servings), meal, date))
}

function RecipeRow({ r, onClick }: { r: Recipe; onClick: () => void }) {
  const n = perServing(r)
  return (
    <button onClick={onClick} className="group flex w-full items-center gap-3 pl-4 text-left active:bg-[var(--fill)]">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_srgb,var(--color-ember)_14%,transparent)] text-[18px] font-bold text-[color:var(--color-ember)]">{r.name.slice(0, 1)}</span>
      <div className="flex min-h-[64px] min-w-0 flex-1 items-center border-b border-[color:var(--line)] py-2 pr-4 group-last:border-b-0">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-medium">{r.name}</div>
          <div className="num truncate text-[13px] text-[color:var(--ink-2)]">{n.kcal} kcal, {fmt(n.protein)} g Protein, {r.minutes} Min.</div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-[color:var(--ink-3)]" />
      </div>
    </button>
  )
}

// ---------------------------------------------------------------------------
// Recipes list
// ---------------------------------------------------------------------------
const FILTERS: { id: Meal | RecipeTag; label: string }[] = [
  { id: 'breakfast', label: 'Frühstück' },
  { id: 'lunch', label: 'Mittag' },
  { id: 'dinner', label: 'Abend' },
  { id: 'snack', label: 'Snack' },
  { id: 'highprotein', label: 'Proteinreich' },
  { id: 'vegetarian', label: 'Vegetarisch' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'quick', label: 'Schnell' },
  { id: 'lowcarb', label: 'Low Carb' },
]

export function RecipesScreen({ pick }: { pick?: { date: string; meal: Meal } }) {
  const push = useNav((s) => s.push)
  const { list } = useRecipes()
  const [q, setQ] = useState('')
  const [filters, setFilters] = useState<(Meal | RecipeTag)[]>(pick ? [pick.meal] : [])
  const shown = list.filter((r) => {
    if (q && !r.name.toLowerCase().includes(q.toLowerCase())) return false
    return filters.every((f) => (['breakfast', 'lunch', 'dinner', 'snack'].includes(f) ? r.meals.includes(f as Meal) : f === 'vegetarian' ? r.tags.includes('vegetarian') || r.tags.includes('vegan') : r.tags.includes(f as RecipeTag)))
  })
  const custom = shown.filter((r) => r.custom)
  const builtin = shown.filter((r) => !r.custom)
  return (
    <Screen title={pick ? `${mealLabel(pick.meal)} planen` : 'Rezepte'} back right={<button aria-label="Eigenes Rezept" onClick={() => push({ name: 'recipeEdit' })} className="press p-2 text-[color:var(--accent)]"><Plus size={24} /></button>}>
      <div className="mx-4 mt-1 flex h-10 items-center gap-2 rounded-[11px] bg-[var(--fill)] px-3">
        <Search size={18} className="text-[color:var(--ink-3)]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rezept suchen" className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-[color:var(--ink-3)]" />
      </div>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {FILTERS.map((f) => (
          <Chip key={f.id} active={filters.includes(f.id)} onClick={() => setFilters(filters.includes(f.id) ? filters.filter((x) => x !== f.id) : [...filters, f.id])}>{f.label}</Chip>
        ))}
      </div>
      {custom.length > 0 && <Section title="Eigene Rezepte">{custom.map((r) => <RecipeRow key={r.id} r={r} onClick={() => push({ name: 'recipe', id: r.id, pick })} />)}</Section>}
      {builtin.length > 0 && <Section title={custom.length ? 'Vorschläge' : undefined}>{builtin.map((r) => <RecipeRow key={r.id} r={r} onClick={() => push({ name: 'recipe', id: r.id, pick })} />)}</Section>}
      {shown.length === 0 && <p className="mx-8 mt-10 text-center text-[15px] text-[color:var(--ink-2)]">Kein Rezept passt zu diesen Filtern.</p>}
    </Screen>
  )
}

// ---------------------------------------------------------------------------
// Recipe detail
// ---------------------------------------------------------------------------
function PlanSheet({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (date: string, meal: Meal) => void }) {
  const days = weekDates(startOfWeek(new Date())).concat(weekDates(new Date(startOfWeek(new Date()).getTime() + 7 * 86400000)))
  const today = todayKey()
  const upcoming = days.filter((d) => d >= today).slice(0, 8)
  const [date, setDate] = useState(today)
  const [meal, setMeal] = useState<Meal>(mealForTime())
  return (
    <Sheet open={open} onClose={onClose} title="Zum Plan hinzufügen">
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pt-2">
        {upcoming.map((d) => (
          <Chip key={d} active={date === d} onClick={() => setDate(d)}>{d === today ? 'Heute' : new Date(`${d}T12:00:00`).toLocaleDateString('de-CH', { weekday: 'short', day: 'numeric' })}</Chip>
        ))}
      </div>
      <div className="flex gap-2 px-4 pt-3">
        {MEALS.map((m) => <Chip key={m.id} active={meal === m.id} onClick={() => setMeal(m.id)}>{shortMeal(m.id)}</Chip>)}
      </div>
      <div className="mx-4 mt-5"><Button className="w-full" onClick={() => onAdd(date, meal)}>Hinzufügen</Button></div>
    </Sheet>
  )
}

export function RecipeScreen({ id, pick }: { id: string; pick?: { date: string; meal: Meal } }) {
  const { byId } = useRecipes()
  const push = useNav((s) => s.push)
  const pop = useNav((s) => s.pop)
  const r = byId.get(id)
  const [servings, setServings] = useState(1)
  const [planOpen, setPlanOpen] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  if (!r) return <Screen title="Rezept" back>{null}</Screen>
  const n = perServing(r)
  const factor = servings / r.servings

  const addToPlan = async (date: string, meal: Meal) => {
    await db.mealPlan.put({ id: uid(), date, meal, recipeId: r.id, servings })
    setPlanOpen(false)
    if (pick) {
      pop()
      pop()
    } else setDone('Zum Plan hinzugefügt')
  }

  return (
    <Screen title={r.name} back>
      <div className="mx-5 -mt-1 flex flex-wrap items-center gap-1.5">
        <span className="flex items-center gap-1 rounded-full bg-[var(--fill)] px-2.5 py-1 text-[13px] font-medium"><Clock size={14} /> {r.minutes} Min.</span>
        {r.tags.map((t) => <span key={t} className="rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] px-2.5 py-1 text-[13px] font-medium text-[color:var(--accent)]">{TAG_DE[t]}</span>)}
      </div>

      <section className="mx-4 mt-4 rounded-[22px] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)]">
        <div className="flex items-end justify-between">
          <div>
            <div className="num text-[40px] font-bold leading-none">{fmt(n.kcal * servings)}</div>
            <div className="mt-1 text-[14px] text-[color:var(--ink-2)]">kcal für {fmt(servings, 2)} {servings === 1 ? 'Portion' : 'Portionen'}</div>
          </div>
          <Stepper value={servings} step={0.5} min={0.5} max={12} onChange={setServings} format={(v) => fmt(v, 1)} />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {([['Protein', n.protein, 'var(--color-ember)'], ['Kohlenhydrate', n.carbs, 'var(--color-sky)'], ['Fett', n.fat, 'var(--color-sun)']] as const).map(([l, v, c]) => (
            <div key={l} className="rounded-[14px] p-2.5" style={{ background: `color-mix(in srgb, ${c} 12%, transparent)` }}>
              <div className="text-[12px] font-semibold" style={{ color: c }}>{l}</div>
              <div className="num text-[18px] font-bold">{fmt(v * servings)} g</div>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-4 mt-3 grid grid-cols-2 gap-2">
        {pick ? (
          <Button className="col-span-2" icon={Plus} onClick={() => addToPlan(pick.date, pick.meal)}>Für {mealLabel(pick.meal)} planen</Button>
        ) : (
          <>
            <Button icon={Plus} onClick={() => setPlanOpen(true)}>Planen</Button>
            <Button variant="tinted" icon={NotebookPen} onClick={async () => { await logRecipe(r, servings, mealForTime(), todayKey()); setDone('Ins Tagebuch eingetragen') }}>Jetzt essen</Button>
          </>
        )}
      </div>
      {done && <p className="mt-2 flex items-center justify-center gap-1.5 text-[15px] font-medium text-[color:var(--color-sage)]"><Check size={16} /> {done}</p>}

      <Section title={`Zutaten für ${fmt(servings, 1)} ${servings === 1 ? 'Portion' : 'Portionen'}`}>
        {r.ingredients.map((i) => <Row key={i.key} title={i.name} value={<span className="num">{formatAmount(i.grams * factor, i.pieceG)}</span>} />)}
      </Section>
      {r.steps.length > 0 && (
        <Section title="Zubereitung">
          <ol className="space-y-3 px-4 py-3.5">
            {r.steps.map((s, k) => (
              <li key={k} className="flex gap-3"><span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--fill)] text-[13px] font-bold">{k + 1}</span><span className="text-[16px] leading-snug">{s}</span></li>
            ))}
          </ol>
        </Section>
      )}
      <Section>
        {r.custom ? (
          <>
            <Row icon={Pencil} iconColor="var(--color-sky)" title="Bearbeiten" chevron onClick={() => push({ name: 'recipeEdit', id: r.id })} />
            <Row icon={Trash2} iconColor="var(--color-danger)" title="Rezept löschen" destructive onClick={async () => {
              const planned = await db.mealPlan.filter((p) => p.recipeId === r.id).toArray()
              await db.recipes.delete(r.id)
              await db.mealPlan.bulkDelete(planned.map((p) => p.id))
              pop()
              undoable('Rezept gelöscht', async () => { await db.recipes.put(r); await db.mealPlan.bulkPut(planned) })
            }} />
          </>
        ) : (
          <Row icon={Copy} iconColor="var(--color-sky)" title="Kopieren und anpassen" chevron onClick={() => push({ name: 'recipeEdit', copyOf: r.id })} />
        )}
      </Section>
      <PlanSheet open={planOpen} onClose={() => setPlanOpen(false)} onAdd={addToPlan} />
    </Screen>
  )
}

// ---------------------------------------------------------------------------
// Own recipes
// ---------------------------------------------------------------------------
function IngredientPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (i: Ingredient) => void }) {
  const [q, setQ] = useState('')
  const saved = useLiveQuery(() => db.foods.orderBy('lastUsed').reverse().limit(50).toArray(), [])
  const nq = q.toLowerCase()
  const base = Object.keys(INGREDIENTS).map((k) => ingredient(k, INGREDIENTS[k][6] ?? 100)).filter((i) => i.name.toLowerCase().includes(nq))
  const foods = [...(saved ?? []), ...BASIC_FOODS]
    .filter((f) => f.name.toLowerCase().includes(nq) && !base.some((b) => b.name === f.name))
    .slice(0, 30)
    .map((f): Ingredient => ({ key: f.id, name: f.brand ? `${f.name} (${f.brand})` : f.name, grams: f.servingG ?? 100, per100: f.per100, category: 'other' }))
  return (
    <Sheet open={open} onClose={onClose} title="Zutat hinzufügen">
      <div className="mx-4 flex h-10 items-center gap-2 rounded-[11px] bg-[var(--fill)] px-3">
        <Search size={18} className="text-[color:var(--ink-3)]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zutat suchen" className="min-w-0 flex-1 bg-transparent text-[17px] outline-none" />
      </div>
      <Section>
        {[...base, ...foods].slice(0, 60).map((i) => (
          <Row key={i.key} title={i.name} subtitle={`${i.per100.kcal} kcal / 100 g`} onClick={() => { onPick(i); setQ('') }} />
        ))}
      </Section>
    </Sheet>
  )
}

const ALL_TAGS: RecipeTag[] = ['vegetarian', 'vegan', 'highprotein', 'quick', 'lowcarb']

export function RecipeEditScreen({ id, copyOf }: { id?: string; copyOf?: string }) {
  const { byId } = useRecipes()
  const pop = useNav((s) => s.pop)
  const source = byId.get(id ?? copyOf ?? '')
  const [r, setR] = useState<Recipe>(() =>
    source
      ? { ...source, id: id ?? `custom-recipe:${uid()}`, name: copyOf ? `${source.name} (eigene)` : source.name, custom: true }
      : { id: `custom-recipe:${uid()}`, name: '', servings: 2, minutes: 20, meals: ['lunch', 'dinner'], tags: [], ingredients: [], steps: [], custom: true },
  )
  const [stepsText, setStepsText] = useState(r.steps.join('\n'))
  const [picker, setPicker] = useState(false)
  const n = perServing(r)
  const up = (patch: Partial<Recipe>) => setR((x) => ({ ...x, ...patch }))
  const valid = r.name.trim() && r.ingredients.length > 0

  return (
    <Screen title={id ? 'Rezept bearbeiten' : 'Neues Rezept'} back>
      <Section>
        <TextField label="Name" value={r.name} onChange={(v) => up({ name: v })} placeholder="z.B. Meine Bowl" />
        <div className="flex min-h-[52px] items-center justify-between border-b border-[color:var(--line)] px-4"><span>Portionen</span><Stepper value={r.servings} min={1} max={12} onChange={(v) => up({ servings: v })} /></div>
        <div className="flex min-h-[52px] items-center justify-between px-4"><span>Zeit</span><Stepper value={r.minutes} step={5} min={5} max={240} format={(v) => `${v} Min.`} onChange={(v) => up({ minutes: v })} /></div>
      </Section>
      <Section title="Passt zu">
        <div className="flex flex-wrap gap-2 p-3">
          {MEALS.map((m) => <Chip key={m.id} active={r.meals.includes(m.id)} onClick={() => up({ meals: r.meals.includes(m.id) ? r.meals.filter((x) => x !== m.id) : [...r.meals, m.id] })}>{shortMeal(m.id)}</Chip>)}
        </div>
      </Section>
      <Section title="Eigenschaften">
        <div className="flex flex-wrap gap-2 p-3">
          {ALL_TAGS.map((t) => <Chip key={t} active={r.tags.includes(t)} onClick={() => up({ tags: r.tags.includes(t) ? r.tags.filter((x) => x !== t) : [...r.tags, t] })}>{TAG_DE[t]}</Chip>)}
        </div>
      </Section>
      <Section title={`Zutaten (ganzes Rezept)`} footer={r.ingredients.length ? `Pro Portion: ${n.kcal} kcal, ${fmt(n.protein)} g Protein, ${fmt(n.carbs)} g Kohlenhydrate, ${fmt(n.fat)} g Fett.` : undefined}>
        {r.ingredients.map((i, k) => (
          <div key={i.key + k} className="flex min-h-[52px] items-center gap-2 border-b border-[color:var(--line)] pl-4 pr-2">
            <span className="min-w-0 flex-1 truncate">{i.name}</span>
            <Stepper value={i.grams} step={i.grams >= 100 ? 10 : 5} min={1} max={5000} format={(v) => `${v} g`} onChange={(v) => up({ ingredients: r.ingredients.map((x, j) => (j === k ? { ...x, grams: v } : x)) })} />
            <button aria-label="Zutat entfernen" onClick={() => up({ ingredients: r.ingredients.filter((_, j) => j !== k) })} className="press p-1.5 text-[color:var(--ink-3)]"><X size={18} /></button>
          </div>
        ))}
        <Row icon={Plus} iconColor="var(--color-sage)" title={<span className="text-[color:var(--accent)]">Zutat hinzufügen</span>} onClick={() => setPicker(true)} />
      </Section>
      <Section title="Zubereitung" footer="Ein Schritt pro Zeile.">
        <textarea value={stepsText} onChange={(e) => setStepsText(e.target.value)} rows={6} placeholder={'Zwiebel hacken …\nAnbraten …'} className="block w-full resize-none bg-transparent px-4 py-3 text-[16px] outline-none placeholder:text-[color:var(--ink-3)]" />
      </Section>
      <div className="mx-4 mt-4">
        <Button
          className="w-full"
          disabled={!valid}
          onClick={async () => {
            await db.recipes.put({ ...r, name: r.name.trim(), steps: stepsText.split('\n').map((s) => s.trim()).filter(Boolean), custom: true })
            pop()
          }}
        >
          Rezept speichern
        </Button>
      </div>
      <IngredientPicker open={picker} onClose={() => setPicker(false)} onPick={(i) => { up({ ingredients: [...r.ingredients, i] }); setPicker(false) }} />
    </Screen>
  )
}

// ---------------------------------------------------------------------------
// Week plan
// ---------------------------------------------------------------------------
export function MealPlanScreen() {
  const push = useNav((s) => s.push)
  const { list, byId } = useRecipes()
  const t = useTargets()
  const [offset, setOffset] = useState(0)
  const monday = useMemo(() => new Date(startOfWeek(new Date()).getTime() + offset * 7 * 86400000), [offset])
  const dates = useMemo(() => weekDates(monday), [monday])
  const today = todayKey()
  const [day, setDay] = useState(() => (dates.includes(today) ? today : dates[0]))
  const items = useLiveQuery(() => db.mealPlan.where('date').between(dates[0], dates[6], true, true).toArray(), [dates[0]])
  const [edit, setEdit] = useState<PlanItem | null>(null)
  const [auto, setAuto] = useState(false)
  const [prefs, setPrefs] = useState({ vegetarian: false, vegan: false, quickOnly: false, replace: false })
  const [msg, setMsg] = useState<string | null>(null)

  const selDay = dates.includes(day) ? day : dates[0]
  const dayItems = (items ?? []).filter((i) => i.date === selDay)
  const totals = dayTotals(dayItems, byId)

  const generate = async () => {
    const keep = prefs.replace ? [] : (items ?? []).filter((i) => i.date >= today)
    if (prefs.replace) await db.mealPlan.bulkDelete((items ?? []).filter((i) => i.date >= today && !i.logged).map((i) => i.id))
    const future = dates.filter((d) => d >= today)
    const plan = generateWeekPlan(list, future, { kcal: t.kcal, protein: t.protein }, prefs, Date.now() % 100000, keep)
    await db.mealPlan.bulkPut(plan)
    setAuto(false)
    toast(`${plan.length} Mahlzeiten geplant`)
    setMsg(`${plan.length} Mahlzeiten geplant`)
  }

  const makeShopping = async () => {
    const all = await db.mealPlan.where('date').between(dates[0] < today ? today : dates[0], dates[6], true, true).toArray()
    const fresh = shoppingFromPlan(all, byId)
    const old = await db.shopping.toArray()
    const checkedKeys = new Set(old.filter((o) => o.checked && !o.manual).map((o) => o.key))
    await db.transaction('rw', db.shopping, async () => {
      await db.shopping.bulkDelete(old.filter((o) => !o.manual).map((o) => o.id))
      await db.shopping.bulkPut(fresh.map((f) => ({ ...f, id: uid(), checked: checkedKeys.has(f.key) ? 1 : 0 })))
    })
    push({ name: 'shopping' })
  }

  const logDay = async () => {
    for (const it of dayItems.filter((i) => !i.logged)) {
      const r = byId.get(it.recipeId)
      if (!r) continue
      await logRecipe(r, it.servings, it.meal, it.date)
      await db.mealPlan.update(it.id, { logged: true })
    }
    setMsg('Tag ins Tagebuch übernommen')
  }

  return (
    <Screen title="Wochenplan" back="Ernährung">
      <div className="mx-4 flex items-center justify-between">
        <button aria-label="Vorherige Woche" onClick={() => setOffset(offset - 1)} className="press grid h-9 w-9 place-items-center rounded-full bg-[var(--fill)]"><ChevronLeft size={20} /></button>
        <div className="text-center">
          <div className="text-[17px] font-semibold">KW {isoWeek(monday)}</div>
          <div className="text-[13px] text-[color:var(--ink-2)]">{new Date(`${dates[0]}T12:00:00`).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' })} bis {new Date(`${dates[6]}T12:00:00`).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' })}</div>
        </div>
        <button aria-label="Nächste Woche" onClick={() => setOffset(offset + 1)} className="press grid h-9 w-9 place-items-center rounded-full bg-[var(--fill)]"><ChevronRight size={20} /></button>
      </div>

      <div className="mx-4 mt-4 grid grid-cols-7 gap-1.5">
        {dates.map((d) => {
          const kcal = dayTotals((items ?? []).filter((i) => i.date === d), byId).kcal
          const ratio = kcal / t.kcal
          return (
            <button key={d} onClick={() => setDay(d)} className={cx('press flex flex-col items-center rounded-[14px] py-2', selDay === d ? 'bg-[var(--ink)] text-[color:var(--bg)]' : 'bg-[var(--surface)] shadow-[var(--shadow-soft)]')}>
              <span className="text-[12px] font-medium opacity-70">{new Date(`${d}T12:00:00`).toLocaleDateString('de-CH', { weekday: 'short' }).replace('.', '')}</span>
              <span className="num text-[18px] font-bold">{new Date(`${d}T12:00:00`).getDate()}</span>
              <span className="mt-0.5 h-1.5 w-1.5 rounded-full" style={{ background: kcal === 0 ? 'transparent' : ratio > 0.85 && ratio < 1.15 ? 'var(--color-sage)' : 'var(--color-sun)' }} />
            </button>
          )
        })}
      </div>

      <section className="mx-4 mt-4 rounded-[18px] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]">
        <div className="flex items-baseline justify-between">
          <span className="text-[15px] font-semibold">{selDay === today ? 'Heute' : new Date(`${selDay}T12:00:00`).toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <span className="num text-[14px] text-[color:var(--ink-2)]">{fmt(totals.kcal)} / {fmt(t.kcal)} kcal, {fmt(totals.protein)} g Protein</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--color-sage)_18%,transparent)]">
          <div className="h-full rounded-full bg-[var(--color-sage)] transition-[width] duration-500" style={{ width: `${Math.min(100, (totals.kcal / t.kcal) * 100)}%` }} />
        </div>
      </section>

      {MEALS.map((m) => (
        <Section key={m.id} title={m.label}>
          {dayItems.filter((i) => i.meal === m.id).map((i) => {
            const r = byId.get(i.recipeId)
            if (!r) return null
            const n = perServing(r)
            return (
              <Row key={i.id} title={r.name} subtitle={`${fmt(i.servings, 2)} ${i.servings === 1 ? 'Portion' : 'Portionen'}${i.logged ? ', im Tagebuch' : ''}`} value={<span className="num">{fmt(n.kcal * i.servings)}</span>} onClick={() => setEdit(i)} right={i.logged ? <Check size={18} className="text-[color:var(--color-sage)]" /> : undefined} />
            )
          })}
          <Row icon={Plus} iconColor="var(--color-sage)" title={<span className="text-[color:var(--accent)]">Planen</span>} onClick={() => push({ name: 'recipes', pick: { date: selDay, meal: m.id } })} />
        </Section>
      ))}

      {msg && <p className="mt-4 flex items-center justify-center gap-1.5 text-[15px] font-medium text-[color:var(--color-sage)]"><Check size={16} /> {msg}</p>}
      <div className="mx-4 mt-4 space-y-2">
        <Button className="w-full" icon={Wand2} onClick={() => setAuto(true)}>Woche automatisch planen</Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="tinted" icon={ShoppingCart} onClick={makeShopping}>Einkaufsliste</Button>
          <Button variant="tinted" icon={NotebookPen} disabled={!dayItems.some((i) => !i.logged)} onClick={logDay}>Ins Tagebuch</Button>
        </div>
      </div>

      <Sheet open={auto} onClose={() => setAuto(false)} title="Woche automatisch planen">
        <p className="mx-6 text-center text-[14px] text-[color:var(--ink-2)]">Plant die restlichen Tage dieser Woche passend zu {fmt(t.kcal)} kcal und {t.protein} g Protein pro Tag, mit Abwechslung.</p>
        <Section>
          {([['vegetarian', 'Vegetarisch'], ['vegan', 'Vegan'], ['quickOnly', 'Nur schnelle Rezepte (bis 20 Min.)'], ['replace', 'Bestehende Planung ersetzen']] as const).map(([k, l]) => (
            <div key={k} className="flex min-h-[46px] items-center border-b border-[color:var(--line)] px-4 last:border-b-0">
              <span className="flex-1">{l}</span>
              <Toggle checked={prefs[k]} label={l} onChange={(v) => setPrefs({ ...prefs, [k]: v })} />
            </div>
          ))}
        </Section>
        <div className="mx-4 mt-4"><Button className="w-full" icon={Sparkles} onClick={generate}>Plan erstellen</Button></div>
      </Sheet>

      <PlanItemSheet item={edit} recipe={edit ? byId.get(edit.recipeId) : undefined} onClose={() => setEdit(null)} />
    </Screen>
  )
}

function PlanItemSheet({ item, recipe, onClose }: { item: PlanItem | null; recipe?: Recipe; onClose: () => void }) {
  const push = useNav((s) => s.push)
  const [servings, setServings] = useState<number | null>(null)
  if (!item || !recipe) return <Sheet open={false} onClose={onClose}>{null}</Sheet>
  const s = servings ?? item.servings
  const n = perServing(recipe)
  const close = () => {
    setServings(null)
    onClose()
  }
  return (
    <Sheet open onClose={close} title={recipe.name}>
      <Section>
        <div className="flex items-center justify-between px-4 py-3"><span>Portionen</span><Stepper value={s} step={0.25} min={0.25} max={10} format={(v) => fmt(v, 2)} onChange={async (v) => { setServings(v); await db.mealPlan.update(item.id, { servings: v }) }} /></div>
        <Row title="Kalorien" value={<span className="num">{fmt(n.kcal * s)} kcal</span>} />
        <Row title="Protein" value={<span className="num">{fmt(n.protein * s)} g</span>} />
      </Section>
      <Section>
        <Row icon={BookOpen} iconColor="var(--color-ember)" title="Rezept ansehen" chevron onClick={() => { close(); push({ name: 'recipe', id: recipe.id }) }} />
        {!item.logged && (
          <Row icon={NotebookPen} iconColor="var(--color-sage)" title="Ins Tagebuch eintragen" onClick={async () => { await logRecipe(recipe, s, item.meal, item.date); await db.mealPlan.update(item.id, { logged: true }); close() }} />
        )}
        <Row icon={Trash2} iconColor="var(--color-danger)" title="Aus dem Plan entfernen" destructive onClick={async () => { await db.mealPlan.delete(item.id); close() }} />
      </Section>
    </Sheet>
  )
}

// ---------------------------------------------------------------------------
// Shopping list
// ---------------------------------------------------------------------------
const CAT_ORDER: ShopCategory[] = ['produce', 'meat', 'dairy', 'grains', 'pantry', 'frozen', 'other']

export function ShoppingScreen() {
  const push = useNav((s) => s.push)
  const items = useLiveQuery(() => db.shopping.toArray(), [])
  const [text, setText] = useState('')
  const groups = useMemo(() => {
    const g = new Map<ShopCategory, ShoppingItem[]>()
    for (const i of [...(items ?? [])].sort((a, b) => a.checked - b.checked || a.name.localeCompare(b.name, 'de'))) g.set(i.category, [...(g.get(i.category) ?? []), i])
    return CAT_ORDER.filter((c) => g.has(c)).map((c) => [c, g.get(c)!] as const)
  }, [items])
  const open = (items ?? []).filter((i) => !i.checked)
  const [priceEdit, setPriceEdit] = useState<ShoppingItem | null>(null)
  const [priceText, setPriceText] = useState('')
  const priceOf = (i: ShoppingItem) => (i.price !== undefined ? { chf: i.price, own: true, staple: false } : (() => {
    const e = estimatePrice(i.key, i.grams)
    return e ? { chf: e.chf, own: false, staple: STAPLES.has(i.key), packs: e.packs } : undefined
  })())
  const cost = useMemo(() => {
    let total = 0
    let staples = 0
    let unknown = 0
    for (const i of open) {
      const p = priceOf(i)
      if (!p) unknown++
      else if (p.staple) staples += p.chf
      else total += p.chf
    }
    return { total, staples, unknown }
  }, [open])

  const addManual = async () => {
    const name = text.trim()
    if (!name) return
    await db.shopping.put({ id: uid(), key: `manual:${name.toLowerCase()}`, name, category: 'other', checked: 0, manual: true })
    setText('')
  }
  const share = async () => {
    const lines = groups.flatMap(([c, list]) => [`${CATEGORY_DE[c]}:`, ...list.filter((i) => !i.checked).map((i) => `- ${i.name}${i.grams ? ` ${formatAmount(i.grams, i.pieceG)}` : ''}`), ''])
    if (cost.total > 0) lines.push(`Geschätzt: ${chf(cost.total)}`)
    const textOut = `Einkaufsliste\n\n${lines.join('\n')}`.trim()
    try {
      if (navigator.share) await navigator.share({ title: 'Einkaufsliste', text: textOut })
      else await navigator.clipboard.writeText(textOut)
    } catch {
      /* cancelled */
    }
  }

  return (
    <Screen title="Einkaufsliste" back right={<button aria-label="Teilen" onClick={share} disabled={!open.length} className="press p-2 text-[color:var(--accent)] disabled:opacity-30"><Share2 size={22} /></button>}>
      <form className="mx-4 mt-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); void addManual() }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Etwas hinzufügen, z.B. Kaffee" className="h-11 min-w-0 flex-1 rounded-[12px] bg-[var(--fill)] px-3 text-[16px] outline-none placeholder:text-[color:var(--ink-3)]" />
        <Button size="md" type="submit" disabled={!text.trim()} icon={Plus} aria-label="Hinzufügen">{''}</Button>
      </form>

      {items && items.length === 0 && (
        <Empty icon={ShoppingCart} title="Die Liste ist leer" text="Plane deine Woche und erstelle daraus die Einkaufsliste. Mengen werden automatisch zusammengezählt." action={<Button size="md" onClick={() => push({ name: 'mealPlan' })}>Zum Wochenplan</Button>} />
      )}

      {open.length > 0 && (
        <section className="enter mx-4 mt-4 rounded-[18px] bg-[var(--surface)] px-4 py-3.5 shadow-[var(--shadow-soft)]">
          <div className="flex items-baseline justify-between">
            <span className="text-[15px] text-[color:var(--ink-2)]">Geschätzte Kosten</span>
            <span className="num text-[22px] font-bold">{chf(cost.total)}</span>
          </div>
          <p className="mt-1 text-[13px] leading-snug text-[color:var(--ink-3)]">
            Richtpreise aus Schweizer Supermärkten, ganze Packungen.{cost.staples > 0 ? ` Vorräte wie Öl oder Gewürze (${chf(cost.staples)}) sind nicht eingerechnet.` : ''}{cost.unknown > 0 ? ` ${cost.unknown} ohne Preis.` : ''} Tippe auf einen Preis, um ihn anzupassen.
          </p>
        </section>
      )}

      {groups.map(([c, list]) => (
        <Section key={c} title={CATEGORY_DE[c]}>
          {list.map((i) => {
            const p = priceOf(i)
            return (
              <div key={i.id} role="button" tabIndex={0} onClick={() => db.shopping.update(i.id, { checked: i.checked ? 0 : 1 })} className="group flex w-full cursor-pointer items-center gap-3 pl-4 text-left active:bg-[var(--fill)]">
                <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-colors', i.checked ? 'border-[color:var(--color-sage)] bg-[var(--color-sage)] text-white' : 'border-[color:var(--ink-3)]')}>{i.checked ? <Check size={14} strokeWidth={3} /> : null}</span>
                <div className="flex min-h-[48px] min-w-0 flex-1 items-center gap-2 border-b border-[color:var(--line)] py-2 pr-3 group-last:border-b-0">
                  <span className="min-w-0 flex-1">
                    <span className={cx('block truncate text-[16px]', i.checked === 1 && 'text-[color:var(--ink-3)] line-through')}>{i.name}</span>
                    <span className="num block text-[13px] text-[color:var(--ink-3)]">{formatAmount(i.grams, i.pieceG)}{p && 'packs' in p && p.packs && p.packs > 1 ? `, ${p.packs} Packungen` : ''}{p?.staple ? ', Vorrat' : ''}</span>
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setPriceEdit(i)
                      setPriceText(p ? p.chf.toFixed(2) : '')
                    }}
                    className={cx('press num shrink-0 rounded-full px-2.5 py-1 text-[14px] font-semibold', p ? (p.staple ? 'text-[color:var(--ink-3)]' : 'bg-[var(--fill)] text-[color:var(--ink)]') : 'bg-[var(--fill)] text-[color:var(--accent)]')}
                  >
                    {p ? `${p.chf.toFixed(2)}${p.own ? ' ✎' : ''}` : '+ Preis'}
                  </button>
                </div>
              </div>
            )
          })}
        </Section>
      ))}

      <Sheet open={!!priceEdit} onClose={() => setPriceEdit(null)} title={priceEdit ? `Preis für ${priceEdit.name}` : ''}>
        <div className="overflow-hidden rounded-[14px] bg-[var(--surface)]">
          <TextField label="Preis" type="text" inputMode="decimal" value={priceText} onChange={setPriceText} suffix="CHF" placeholder="0.00" />
        </div>
        <p className="mt-2 px-1 text-[13px] text-[color:var(--ink-3)]">Gilt für die ganze Menge auf der Liste.</p>
        <div className="mt-4 flex gap-2">
          {priceEdit?.price !== undefined && (
            <Button variant="tinted" className="flex-1" onClick={async () => { await db.shopping.update(priceEdit.id, { price: undefined }); setPriceEdit(null) }}>Richtpreis</Button>
          )}
          <Button
            className="flex-1"
            onClick={async () => {
              const v = parseFloat(priceText.replace(',', '.'))
              if (priceEdit && Number.isFinite(v) && v >= 0) await db.shopping.update(priceEdit.id, { price: Math.round(v * 100) / 100 })
              setPriceEdit(null)
            }}
          >
            Speichern
          </Button>
        </div>
      </Sheet>

      {items && items.some((i) => i.checked) && (
        <div className="mx-4 mt-4">
          <Button variant="tinted" className="w-full" icon={Trash2} onClick={async () => { const gone = items.filter((i) => i.checked); await db.shopping.bulkDelete(gone.map((i) => i.id)); undoable(`${gone.length} ${gone.length === 1 ? 'Artikel' : 'Artikel'} entfernt`, () => db.shopping.bulkPut(gone)) }}>Erledigte entfernen</Button>
        </div>
      )}
    </Screen>
  )
}
