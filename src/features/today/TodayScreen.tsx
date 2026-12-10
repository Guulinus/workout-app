import { SkillToday } from '@/features/skills/SkillScreens'
import { HabitsToday } from '@/features/habits/HabitScreens'
import { ChallengeToday } from '@/features/progress/ChallengeViews'
import { useLiveQuery } from 'dexie-react-hooks'
import { Play, RotateCcw, Timer } from 'lucide-react'
import { useActivePlan, useCatalog, useProfile, useSettings } from '@/app/hooks'
import { Fragment, useEffect, type ReactNode } from 'react'
import type { TodayCard } from '@/lib/types'
import { DEFAULT_TODAY } from '@/features/profile/SettingsScreen'
import { RankCard } from '@/features/progress/RankViews'
import { useBadges } from '@/features/progress/ProgressScreen'
import { goTo } from '@/app/nav'
import { Award, Flame, Utensils } from 'lucide-react'
import { useNav } from '@/app/nav'
import { db, saveSettings } from '@/db/db'
import { todayKey } from '@/lib/id'
import { isDeloadWeek } from '@/features/plan/generator'
import { readinessScore } from '@/features/plan/progression'
import { useWorkout } from '@/features/workout/workoutStore'
import { Button, Rings, Screen, Section, cx } from '@/ui'
import { Avatar } from '@/features/avatar/Avatar'
import { avatarOf } from '@/features/avatar/config'
import { useDayTotals, useTargets } from '@/features/nutrition/NutritionScreens'

export function startOfWeek(d = new Date()): Date {
  const x = new Date(d)
  const day = (x.getDay() + 6) % 7 // Monday = 0
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - day)
  return x
}

export function estimateMinutes(exCount: number, sets: number, restAvg: number): number {
  return Math.round((sets * (40 + restAvg)) / 60 + exCount * 1.5 + 5)
}

const SCALES = [
  { key: 'sleep', label: 'Schlaf', low: 'schlecht', high: 'super' },
  { key: 'energy', label: 'Energie', low: 'müde', high: 'voll da' },
  { key: 'soreness', label: 'Muskelkater', low: 'stark', high: 'keiner' },
] as const

function ReadinessCard() {
  const today = todayKey()
  const r = useLiveQuery(() => db.readiness.get(today), [today])
  const set = (key: (typeof SCALES)[number]['key'], v: number) =>
    db.readiness.put({ date: today, sleep: 3, energy: 3, soreness: 3, ...(r ?? {}), [key]: v })
  const score = r ? readinessScore(r.sleep, r.energy, r.soreness) : null
  return (
    <Section
      title="Wie fühlst du dich heute?"
      footer={score === null ? 'Dein Training passt sich an: an schlechten Tagen gibt es etwas weniger Sätze.' : score < 2.5 ? 'Leichter Tag: Heute gibt es pro Übung einen Satz weniger. Erholung ist Teil des Trainings.' : score >= 4 ? 'Top Voraussetzungen. Gib heute alles.' : 'Gute Basis für ein normales Training.'}
    >
      <div className="space-y-3 px-4 py-3.5">
        {SCALES.map((s) => (
          <div key={s.key}>
            <div className="mb-1.5 flex justify-between text-[14px]">
              <span className="font-medium">{s.label}</span>
              <span className="text-[color:var(--ink-3)]">{s.low} bis {s.high}</span>
            </div>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((v) => (
                <button
                  key={v}
                  aria-label={`${s.label} ${v} von 5`}
                  onClick={() => set(s.key, v)}
                  className={cx('press h-9 flex-1 rounded-[9px] text-[15px] font-semibold num', r && r[s.key] === v ? 'bg-[var(--color-sky)] text-white' : 'bg-[var(--fill)] text-[color:var(--ink-2)]')}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}

export function TodayScreen() {
  const settings = useSettings()
  const profile = useProfile()
  const plan = useActivePlan()
  const catalog = useCatalog()
  const openWorkout = useNav((s) => s.openWorkout)
  const running = useWorkout((s) => s.session)
  const weekStart = startOfWeek().getTime()
  const sessions = useLiveQuery(() => db.sessions.where('startedAt').aboveOrEqual(weekStart - 7 * 86400000 * 12).toArray(), [weekStart])
  const r = useLiveQuery(() => db.readiness.get(todayKey()), [])
  const food = useDayTotals(todayKey()).totals
  const targets = useTargets(todayKey())

  const thisWeek = (sessions ?? []).filter((s) => s.startedAt >= weekStart && s.endedAt)
  const goalDays = profile?.daysPerWeek ?? 3
  // Week streak: consecutive past weeks with all planned trainings done (current week counts once reached)
  let streak = 0
  for (let w = 0; w < 12; w++) {
    const from = weekStart - w * 7 * 86400000
    const n = (sessions ?? []).filter((s) => s.endedAt && s.startedAt >= from && s.startedAt < from + 7 * 86400000).length
    if (n >= goalDays) streak++
    else if (w > 0) break
  }
  const readiness = r ? readinessScore(r.sleep, r.energy, r.soreness) : null
  const day = plan ? plan.days[plan.nextDay] : undefined
  const sets = day?.exercises.reduce((a, e) => a + e.sets, 0) ?? 0
  const rest = day && day.exercises.length ? day.exercises.reduce((a, e) => a + e.restSec, 0) / day.exercises.length : 90
  const hour = new Date().getHours()
  const greeting = hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Hallo' : 'Guten Abend'
  const days = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
  const trainedDays = new Set(thisWeek.map((s) => (new Date(s.startedAt).getDay() + 6) % 7))
  const todayIdx = (new Date().getDay() + 6) % 7

  const cards: Record<TodayCard, ReactNode> = {
    rings: (
      <section className="mx-4 mt-4 rounded-[22px] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)]">
        <div className="flex items-center gap-5">
          <Rings
            rings={[
              { value: thisWeek.length / goalDays, color: 'var(--color-ember)', label: 'Training' },
              { value: food.kcal / Math.max(1, targets.kcal), color: 'var(--color-sage)', label: 'Ernährung' },
              { value: readiness ? readiness / 5 : 0, color: 'var(--color-sky)', label: 'Erholung' },
            ]}
          />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div>
              <div className="text-[13px] font-medium text-[color:var(--color-ember)]">Training</div>
              <div className="num text-[22px] font-bold leading-none">
                {thisWeek.length}<span className="text-[15px] font-semibold text-[color:var(--ink-3)]">/{goalDays} diese Woche</span>
              </div>
            </div>
            <div>
              <div className="text-[13px] font-medium text-[color:var(--color-sage)]">Ernährung</div>
              <div className="num text-[22px] font-bold leading-none">
                {food.kcal}<span className="text-[15px] font-semibold text-[color:var(--ink-3)]">/{targets.kcal} kcal</span>
              </div>
            </div>
            <div>
              <div className="text-[13px] font-medium text-[color:var(--color-sky)]">Erholung</div>
              <div className="num text-[22px] font-bold leading-none">
                {readiness ?? '–'}<span className="text-[15px] font-semibold text-[color:var(--ink-3)]">/5</span>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-5 flex justify-between">
          {days.map((d, i) => (
            <div key={d} className="flex flex-col items-center gap-1.5">
              <span className={cx('text-[12px] font-medium', i === todayIdx ? 'text-[color:var(--ink)]' : 'text-[color:var(--ink-3)]')}>{d}</span>
              <span className={cx('h-2.5 w-2.5 rounded-full', trainedDays.has(i) ? 'bg-[var(--color-ember)]' : i === todayIdx ? 'ring-2 ring-[var(--color-ember)]/50' : 'bg-[var(--fill)]')} />
            </div>
          ))}
        </div>
        {streak > 0 && <p className="mt-4 text-[14px] text-[color:var(--ink-2)]">{thisWeek.length >= goalDays ? (streak === 1 ? 'Wochenziel erreicht.' : `${streak} Wochen in Folge dein Ziel erreicht.`) : `${streak} ${streak === 1 ? 'Woche' : 'Wochen'} in Folge geschafft. Noch ${goalDays - thisWeek.length} ${goalDays - thisWeek.length === 1 ? 'Training' : 'Trainings'} diese Woche, dann geht die Serie weiter.`}</p>}
      </section>
    ),
    next: (
      <>
      {running ? (
        <section className="mx-4 mt-4 rounded-[22px] bg-[var(--accent)] p-5 text-white">
          <div className="text-[14px] font-medium opacity-85">Läuft gerade</div>
          <div className="title-round mt-0.5 text-[26px] font-bold">{running.dayName}</div>
          <Button variant="plain" className="mt-3 w-full !bg-white !text-[color:var(--accent)]" icon={RotateCcw} onClick={() => openWorkout({})}>
            Weitermachen
          </Button>
        </section>
      ) : (
        day && (
          <section className="mx-4 mt-4 rounded-[22px] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between text-[14px] font-medium text-[color:var(--ink-2)]">
              <span>Nächstes Training</span>
              {plan && isDeloadWeek(plan) && <span className="rounded-full bg-[color-mix(in_srgb,var(--color-sky)_16%,transparent)] px-2.5 py-0.5 text-[13px] text-[color:var(--color-sky)]">Erholungswoche</span>}
            </div>
            <div className="title-round mt-1 text-[28px] font-bold leading-tight">{day.name}</div>
            <div className="text-[15px] text-[color:var(--ink-2)]">{day.focus}</div>
            <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto">
              {day.exercises.map((e) => (
                <span key={e.exerciseId} className="shrink-0 rounded-full bg-[var(--fill)] px-2.5 py-1 text-[13px]">
                  {catalog?.get(e.exerciseId)?.title ?? '…'}
                </span>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Button className="flex-1" icon={Play} onClick={() => openWorkout({ dayId: day.id })}>
                Training starten
              </Button>
              <div className="flex items-center gap-1 text-[15px] text-[color:var(--ink-2)]">
                <Timer size={17} />
                <span className="num">~{estimateMinutes(day.exercises.length, sets, rest)} Min.</span>
              </div>
            </div>
          </section>
        )
      )}

      </>
    ),
    readiness: <ReadinessCard />,
    rank: <RankCard />,
    nutrition: <NutritionMini />,
    badges: <NextBadge />,
    challenge: <ChallengeToday />,
    skill: <SkillToday />,
    habits: <HabitsToday />,
  }
  const order = settings.todayCards ?? DEFAULT_TODAY
  // show new cards once to people who customised their cards before they existed
  useEffect(() => {
    const v = settings.cardsVersion ?? 1
    if (!settings.todayCards || v >= 4) return
    const add = (list: TodayCard[], c: TodayCard) => {
      const rest = list.filter((x) => x !== c)
      const at = rest.indexOf('next') + 1
      return [...rest.slice(0, at), c, ...rest.slice(at)]
    }
    let list = settings.todayCards
    if (v < 2) list = add(list, 'skill')
    if (v < 3) list = add(list, 'habits')
    if (!list.includes('nutrition')) list = add(list, 'nutrition')
    void saveSettings({ todayCards: list, cardsVersion: 4 })
  }, [settings.todayCards, settings.cardsVersion])
  return (
    <Screen title={profile?.name ? `${greeting}, ${profile.name}` : greeting} right={<span className="flex items-center gap-2"><span className="flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--color-ember)_16%,transparent)] px-2.5 py-1 text-[15px] font-bold text-[color:var(--color-ember)]" aria-label={`Serie: ${streak} Wochen`}><Flame size={17} className={streak > 0 ? "fill-current" : ""} /><span className="num">{streak}</span></span>{profile && <button onClick={() => { useNav.getState().setTab('profile'); useNav.getState().push({ name: 'avatar' }) }} aria-label="Avatar gestalten" className="press rounded-full"><Avatar config={avatarOf(profile)} size={34} /></button>}</span>}>
      <p className="-mt-1 px-5 text-[15px] text-[color:var(--ink-2)]">{new Date().toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' })}</p>

      {!settings.strengthTests?.length && !settings.hideTestHint && <TestHint />}
      {order.map((id) => <Fragment key={id}>{cards[id]}</Fragment>)}
    </Screen>
  )
}

function NutritionMini() {
  const t = useTargets(todayKey())
  const food = useDayTotals(todayKey()).totals
  const pct = (v: number, max: number) => `${Math.min(100, Math.round((v / Math.max(1, max)) * 100))}%`
  return (
    <section className="mx-4 mt-4 rounded-[22px] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)]">
      <div className="flex items-center justify-between">
        <span className="text-[14px] font-medium text-[color:var(--ink-2)]">Ernährung heute</span>
        <button onClick={() => goTo('nutrition', { name: 'addFood', meal: 'snack', date: todayKey(), mode: 'search' })} className="press flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-sage)_16%,transparent)] px-3 py-1.5 text-[14px] font-semibold text-[color:var(--color-sage)]">
          <Utensils size={15} /> Eintragen
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-4">
        {([['Kalorien', food.kcal, t.kcal, 'kcal', 'var(--color-sage)'], ['Protein', food.protein, t.protein, 'g', 'var(--color-ember)']] as const).map(([l, v, max, u, c]) => (
          <div key={l}>
            <div className="num text-[22px] font-bold leading-none">{Math.round(v)}<span className="text-[14px] font-semibold text-[color:var(--ink-3)]">/{max} {u}</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: `color-mix(in srgb, ${c} 18%, transparent)` }}><div className="h-full rounded-full" style={{ width: pct(v, max), background: c }} /></div>
            <div className="mt-1 text-[12px] text-[color:var(--ink-3)]">{l}</div>
          </div>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-4 border-t border-[color:var(--line)] pt-3">
        {([['Kohlenhydrate', food.carbs, t.carbs, 'var(--color-sky)'], ['Fett', food.fat, t.fat, 'var(--color-sun)']] as const).map(([l, v, max, c]) => (
          <div key={l}>
            <div className="flex items-baseline justify-between text-[12px]">
              <span className="text-[color:var(--ink-3)]">{l}</span>
              <span className="num font-semibold">{Math.round(v)}<span className="font-normal text-[color:var(--ink-3)]">/{max} g</span></span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full" style={{ background: `color-mix(in srgb, ${c} 18%, transparent)` }}><div className="h-full rounded-full" style={{ width: pct(v, max), background: c }} /></div>
          </div>
        ))}
      </div>
      {t.kcal - food.kcal > 0 && food.protein < t.protein && (
        <p className="mt-3 text-[13px] text-[color:var(--ink-2)]">Noch {Math.round(t.kcal - food.kcal)} kcal und {Math.round(t.protein - food.protein)} g Protein offen.</p>
      )}
    </section>
  )
}

function NextBadge() {
  const badges = useBadges()
  const next = badges.filter((b) => !b.unlocked).sort((a, b) => b.progress - a.progress)[0]
  if (!next) return null
  return (
    <button onClick={() => goTo('progress', { name: 'badges' })} className="press mx-4 mt-4 flex w-[calc(100%-2rem)] items-center gap-4 rounded-[22px] bg-[var(--surface)] p-5 text-left shadow-[var(--shadow-soft)]">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--color-sun)_18%,transparent)] text-[color:var(--color-sun)]"><Award size={24} /></span>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] text-[color:var(--ink-2)]">Nächstes Abzeichen</div>
        <div className="truncate text-[17px] font-semibold">{next.title}</div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--fill)]"><div className="h-full rounded-full bg-[var(--color-sun)]" style={{ width: `${Math.round(next.progress * 100)}%` }} /></div>
        <div className="mt-1 text-[12px] text-[color:var(--ink-3)]">{next.text}</div>
      </div>
    </button>
  )
}

/** Until the first strength test: invite to it, so the plan can fit the person. */
function TestHint() {
  return (
    <section className="enter mx-4 mt-4 rounded-[22px] bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))] p-4 shadow-[var(--shadow-soft)]">
      <div className="text-[17px] font-semibold">Lass die App dich kennenlernen</div>
      <p className="mt-1 text-[14px] leading-snug text-[color:var(--ink-2)]">Mach den Stärketest und den Körper-Scan. Danach passen sich Übungen, Fokus und Skill-Tipps an dich an.</p>
      <div className="mt-3 flex gap-2">
        <button onClick={() => goTo('progress', { name: 'strengthTest' })} className="press rounded-full bg-[var(--accent)] px-4 py-2 text-[15px] font-semibold text-white">Stärketest</button>
        <button onClick={() => goTo('progress', { name: 'physique' })} className="press rounded-full bg-[var(--fill)] px-4 py-2 text-[15px] font-semibold">Körper-Scan</button>
        <button onClick={() => void saveSettings({ hideTestHint: true })} className="press ml-auto px-2 text-[14px] text-[color:var(--ink-3)]">Später</button>
      </div>
    </section>
  )
}
