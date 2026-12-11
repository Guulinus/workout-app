import { ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useCatalog, useProfile, useSessions, useSetting } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { getSettings, saveSettings } from '@/db/db'
import { haptic } from '@/lib/haptics'
import { Row, Screen, Section, cx } from '@/ui'
import { toast } from '@/ui/feedback'
import { ArrowDownRight, ArrowUpRight, Hourglass, TrendingUp } from 'lucide-react'
import { hasEquipment, isAllowed } from '@/lib/exercises'
import type { Exercise } from '@/lib/types'
import { GRACE_DAYS, GROUP_DE, GROUP_PATTERNS, STARTER, TIERS, computeRanks, diffRanks, fade, nextStepScore, nextTierScore, overallPath, ranksWith, requirement, setDetail, setScore, stepHint, stepLabel, tierOf, type GroupRank, type RankGroup, type Requirement } from './ranks'
import { Emblem } from './Celebration'
import { levelFromXp, totalXp } from './xp'
import { levelPlan } from './LevelScreen'

export function useRanks() {
  const catalog = useCatalog()
  const profile = useProfile()
  const sessions = useSessions()
  return useMemo(() => (catalog && profile && sessions ? computeRanks(sessions, catalog, profile) : null), [catalog, profile, sessions])
}

/**
 * Keeps the saved rank state in step with your training. Ups after a workout are celebrated
 * there; drops (a group you have not trained for weeks) get a short note here.
 */
export function RankSync() {
  const ranks = useRanks()
  const busy = useRef(false)
  useEffect(() => {
    if (!ranks || busy.current) return
    busy.current = true
    void (async () => {
      try {
        const st = await getSettings()
        const d = diffRanks(st.rankState, ranks)
        if (!d) return
        await saveSettings({ rankState: d.state })
        const down = d.changes.find((c) => c.what !== 'overall' && c.to < c.from)
        if (down && down.what !== 'overall') toast(`${GROUP_DE[down.what]} ist auf ${stepLabel(down.to)} gesunken. Trainiere sie wieder, um aufzusteigen.`)
      } finally {
        busy.current = false
      }
    })()
  }, [ranks])
  return null
}

/** Kept for compatibility: the emblem is the medal now. */
export function Medal({ score, size = 76 }: { score: number; size?: number }) {
  return <Emblem score={score} size={size} />
}

export function useLevel() {
  const sessions = useSessions()
  return useMemo(() => levelFromXp(totalXp(sessions ?? [])), [sessions])
}

export function RankCard() {
  const ranks = useRanks()
  const sessions = useSessions()
  const hints = useHints()
  const catalog = useCatalog()
  const push = useNav((s) => s.push)
  const plan = useMemo(() => levelPlan(sessions ?? [], totalXp(sessions ?? [])), [sessions])
  if (!ranks) return null
  const t = tierOf(ranks.overall)
  const top = t.index === TIERS.length - 1
  const next = TIERS[Math.min(TIERS.length - 1, t.index + 1)]
  const lv = plan.lv
  // two halves with one job each: the rank says how strong you are, the level how much you train
  return (
    <section className="mx-4 mt-4 overflow-hidden rounded-[22px] bg-[var(--surface)] shadow-[var(--shadow-soft)]">
      <button onClick={() => { haptic(); push({ name: 'ranks' }) }} className="press flex w-full items-center gap-4 p-5 pb-4 text-left active:bg-[var(--fill)]">
        <Medal score={ranks.overall} size={68} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[13px] font-medium text-[color:var(--ink-2)]">Rang, deine Kraft</span>
            {!top && <span className="num text-[13px] font-semibold" style={{ color: t.color }}>{Math.round(t.progress * 100)} %</span>}
          </div>
          <div className="title-round text-[26px] font-black leading-tight" style={{ color: t.color }}>{t.label}</div>
          {!top && (
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--fill)]">
              <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.max(3, Math.round(t.progress * 100))}%`, background: t.color }} />
            </div>
          )}
          <div className="mt-1.5 truncate text-[13px] text-[color:var(--ink-2)]">
            {top ? 'Höchster Rang erreicht' : hints?.focus ? `Nächster Schritt: ${hints.focus.text} ${catalog?.get(hints.focus.exerciseId)?.title ?? ''}` : `Nächster Rang: ${next.name}`}
          </div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-[color:var(--ink-3)]" />
      </button>
      <div className="mx-5 h-px bg-[var(--line)]" />
      <button onClick={() => { haptic(); push({ name: 'level' }) }} className="press flex w-full items-center gap-4 p-5 pt-4 text-left active:bg-[var(--fill)]">
        <span className="num grid h-[68px] w-[68px] shrink-0 place-items-center rounded-[18px] bg-[var(--accent)] text-white">
          <span className="text-center leading-none">
            <span className="block text-[11px] font-semibold opacity-85">Level</span>
            <span className="block text-[28px] font-black">{lv.level}</span>
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[13px] font-medium text-[color:var(--ink-2)]">Level, dein Fleiss</span>
            <span className="num text-[13px] font-semibold text-[color:var(--accent)]">{lv.into} / {lv.need} XP</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--fill)]">
            <div className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-700" style={{ width: `${Math.max(3, (lv.into / lv.need) * 100)}%` }} />
          </div>
          <div className="mt-1.5 truncate text-[13px] text-[color:var(--ink-2)]">
            Noch {plan.missing} XP, etwa {plan.workouts === 1 ? 'ein Training' : `${plan.workouts} Trainings`} bis Level {lv.level + 1}
          </div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-[color:var(--ink-3)]" />
      </button>
    </section>
  )
}

/** Reps of the best set, to suggest a weight for the same rep count. */
const repsOf = (g: GroupRank) => parseInt(g.detail ?? '') || 8

export function useHints() {
  const ranks = useRanks()
  const catalog = useCatalog()
  const profile = useProfile()
  return useMemo(() => {
    if (!ranks || !catalog || !profile) return null
    const byGroup = new Map(ranks.groups.map((g) => [g.group, stepHint(g, catalog, profile, repsOf(g))]))
    // the weakest group lifts the overall rank the most
    const weakest = [...ranks.groups].sort((a, b) => a.score - b.score)[0]
    return { byGroup, weakest, focus: byGroup.get(weakest.group) }
  }, [ranks, catalog, profile])
}

/** Your last rank ups and downs, newest first. */
function RankHistory() {
  const history = useSetting((s) => s.rankState?.history)
  if (!history?.length) return null
  return (
    <Section title="Verlauf">
      {history.slice(0, 12).map((c, i) => {
        const up = c.to > c.from
        return (
          <div key={`${c.at}-${c.what}-${i}`} className="flex items-center gap-3 border-b border-[color:var(--line)] px-4 py-2.5 last:border-b-0">
            <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-full', up ? 'bg-[color-mix(in_srgb,var(--color-sage)_18%,transparent)] text-[color:var(--color-sage)]' : 'bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[color:var(--color-danger)]')}>
              {up ? <ArrowUpRight size={17} /> : <ArrowDownRight size={17} />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold">{c.what === 'overall' ? 'Gesamtrang' : GROUP_DE[c.what]}</div>
              <div className="text-[13px] text-[color:var(--ink-2)]">{stepLabel(c.from)} → <span style={{ color: tierOf(Math.floor(c.to / 3)).color }}>{stepLabel(c.to)}</span></div>
            </div>
            <span className="text-[12px] text-[color:var(--ink-3)]">{new Date(c.at).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' })}</span>
          </div>
        )
      })}
    </Section>
  )
}

function LevelRow() {
  const lv = useLevel()
  const push = useNav((s) => s.push)
  return (
    <Section>
      <Row
        leading={<span className="num grid h-9 w-9 place-items-center rounded-[10px] bg-[var(--accent)] text-[15px] font-black text-white">{lv.level}</span>}
        title={`Level ${lv.level}`}
        subtitle={`Level kommt vom Trainieren, der Rang von deiner Kraft. Noch ${lv.need - lv.into} XP bis Level ${lv.level + 1}`}
        chevron
        onClick={() => push({ name: 'level' })}
      />
    </Section>
  )
}

export function RanksScreen() {
  const ranks = useRanks()
  const catalog = useCatalog()
  const hints = useHints()
  const push = useNav((s) => s.push)
  if (!ranks) return <Screen title="Ränge" back>{null}</Screen>
  const t = tierOf(ranks.overall)
  return (
    <Screen title="Ränge" back>
      <div className="mt-2 flex flex-col items-center">
        <Emblem score={ranks.overall} size={130} glow={ranks.overall >= 1} />
        <div className="title-round mt-3 text-[34px] font-black" style={{ color: t.color }}>{t.label}</div>
        <p className="mx-10 mt-1 text-center text-[14px] text-[color:var(--ink-2)]">Durchschnitt aller sechs Muskelgruppen. Wer eine Gruppe auslässt, steigt langsamer auf.</p>
      </div>
      {hints?.focus && (
        <section className="enter mx-4 mt-5 rounded-[20px] p-4" style={{ background: `color-mix(in srgb, ${t.color} 14%, var(--surface))` }}>
          <div className="flex items-center gap-2 text-[14px] font-semibold" style={{ color: t.color }}><TrendingUp size={17} /> So steigst du am schnellsten auf</div>
          <p className="mt-1.5 text-[16px] leading-snug">
            Trainiere <b>{GROUP_DE[hints.weakest.group]}</b>, das ist deine schwächste Gruppe. Schaffe <b>{hints.focus.text}</b> bei <b>{catalog?.get(hints.focus.exerciseId)?.title}</b>, dann steigt {GROUP_DE[hints.weakest.group]} auf {hints.focus.next}.
          </p>
        </section>
      )}
      <LevelRow />
      <OverallPath groups={ranks.groups} overall={ranks.overall} />
      <Section title="Muskelgruppen (antippen für Details)" footer={`Berechnet aus deinem besten Satz relativ zum Körpergewicht (geschätztes Maximum; bei Gewichten zählen höchstens 12 Wiederholungen, mehr ist Ausdauer). Bei Körpergewichtsübungen zählen Wiederholungen, Variante und Zusatzgewicht. Ein Bestwert zählt ${GRACE_DAYS / 7} Wochen voll, danach sinkt der Rang alle drei Wochen um eine Unterstufe, bis du die Gruppe wieder trainierst.`}>
        {ranks.groups.map((g) => {
          const gt = tierOf(g.score)
          return (
            <button key={g.group} onClick={() => { haptic(); push({ name: 'rankGroup', group: g.group }) }} className="press flex w-full items-center gap-3 border-b border-[color:var(--line)] px-4 py-3 text-left last:border-b-0 active:bg-[var(--fill)]">
              <Medal score={g.score} size={44} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[16px] font-semibold">{GROUP_DE[g.group]}</span>
                  <span className="text-[14px] font-semibold" style={{ color: gt.color }}>{gt.label}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--fill)]">
                  <div className="h-full rounded-full" style={{ width: `${Math.round((gt.index === TIERS.length - 1 ? 1 : gt.progress) * 100)}%`, background: gt.color }} />
                </div>
                <div className="mt-1 truncate text-[12px] text-[color:var(--ink-3)]">
                  {g.bestExercise ? `Bestwert ${catalog?.get(g.bestExercise)?.title ?? ''}: ${g.detail}` : 'Noch nicht trainiert'}
                </div>
                {g.fadesAt && g.score > 0 && g.fadesAt - Date.now() < 14 * 86_400_000 && (
                  <div className="mt-0.5 flex items-center gap-1 text-[12px] font-medium text-[color:var(--color-warn,#d97706)]">
                    <Hourglass size={12} />
                    {g.fadesAt <= Date.now() ? 'Sinkt gerade: trainiere diese Gruppe wieder' : `Sinkt ab ${new Date(g.fadesAt).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' })}, wenn du sie nicht trainierst`}
                  </div>
                )}
                {hints?.byGroup.get(g.group) && (
                  <div className="mt-0.5 text-[13px] font-medium text-[color:var(--ink-2)]">
                    Für {hints.byGroup.get(g.group)!.next}: {hints.byGroup.get(g.group)!.text}{g.bestExercise ? '' : ` ${catalog?.get(hints.byGroup.get(g.group)!.exerciseId)?.title ?? ''}`}
                  </div>
                )}
              </div>
              <ChevronRight size={18} className="shrink-0 text-[color:var(--ink-3)]" />
            </button>
          )
        })}
      </Section>
      <RankHistory />
      <Section title="Stufen" footer="Jede Stufe hat drei Unterstufen (I bis III). Ab Gold gibt es Lorbeeren, ab Platin einen Edelstein, Elite trägt die Krone.">
        <div className="grid grid-cols-4 gap-y-4 px-2 py-4">
          {TIERS.map((x, i) => (
            <div key={x.name} className={cx('flex flex-col items-center gap-1 transition-opacity', i > t.index && 'opacity-45')}>
              <Emblem score={i === 0 ? 0 : i === TIERS.length - 1 ? i : i + 0.01} size={56} shine={i === t.index} />
              <span className={cx('text-[12px] font-semibold', i === t.index ? '' : 'text-[color:var(--ink-2)]')} style={i === t.index ? { color: x.color } : undefined}>{x.name}</span>
            </div>
          ))}
        </div>
      </Section>
    </Screen>
  )
}

/** Which group steps lift the overall rank to the next step. */
function OverallPath({ groups, overall }: { groups: GroupRank[]; overall: number }) {
  const push = useNav((s) => s.push)
  const path = useMemo(() => overallPath(groups), [groups])
  if (!path.length) return null
  const next = tierOf(nextStepScore(overall) + 1e-6).label
  return (
    <Section title={`Zum Gesamtrang ${next}`} footer="Dein Gesamtrang ist der Durchschnitt aller sechs Gruppen. Diese Schritte bringen ihn am schnellsten eine Stufe höher.">
      {path.map((p) => {
        const c = tierOf(p.to).color
        return (
          <Row
            key={p.group}
            leading={<Emblem score={p.to} size={30} shine={false} />}
            title={GROUP_DE[p.group]}
            subtitle={<span>auf <b style={{ color: c }}>{tierOf(p.to).label}</b> bringen</span>}
            chevron
            onClick={() => push({ name: 'rankGroup', group: p.group })}
          />
        )
      })}
    </Section>
  )
}

interface Option {
  ex: Exercise
  need: Requirement
  /** your best set of this exercise, if any */
  best?: { detail: string; score: number; vest?: boolean }
}

/** Your best set per exercise, faded like the ranks. */
function useBestByExercise(group: RankGroup) {
  const sessions = useSessions()
  const catalog = useCatalog()
  const profile = useProfile()
  return useMemo(() => {
    const m = new Map<string, { detail: string; score: number; reps: number; vest?: boolean }>()
    if (!sessions || !catalog || !profile) return m
    const now = Date.now()
    for (const s of sessions) {
      if (!s.endedAt) continue
      const minus = fade(now - s.endedAt)
      for (const e of s.exercises) {
        const ex = catalog.get(e.exerciseId)
        if (!ex?.pattern || !GROUP_PATTERNS[group].includes(ex.pattern)) continue
        for (const set of e.sets) {
          if (!set.done) continue
          const raw = setScore(ex, set.reps, set.weightKg, profile)
          if (raw === undefined) continue
          const sc = Math.max(0, raw - minus)
          const cur = m.get(ex.id)
          if (!cur || sc > cur.score) m.set(ex.id, { score: sc, reps: set.reps, vest: ex.load !== 'weight' && !!set.weightKg, detail: setDetail(ex, set.reps, set.weightKg) })
        }
      }
    }
    return m
  }, [sessions, catalog, profile, group])
}

/** Exercises that move this group, with what one set needs for `score`. Yours first. */
function useOptions(group: RankGroup, score: number): Option[] {
  const catalog = useCatalog()
  const profile = useProfile()
  const best = useBestByExercise(group)
  return useMemo(() => {
    if (!catalog || !profile) return []
    const list: (Option & { rank: number })[] = []
    for (const ex of catalog.values()) {
      if (!ex.curated || !ex.pattern || !GROUP_PATTERNS[group].includes(ex.pattern) || !ranksWith(ex)) continue
      const mine = best.get(ex.id)
      if (!mine && (!hasEquipment(ex, profile.equipment) || !isAllowed(ex, profile.limitations))) continue
      const reps = mine ? Math.min(12, Math.max(3, mine.reps)) : 8
      const need = requirement(ex, score, profile, reps)
      if (!need) continue
      // bodyweight ladders: only variants where the number makes sense for you
      if (!need.kg && (need.reps < 2 || need.reps > 45) && !mine) continue
      const rank = (mine ? 100 + mine.score : 0) + (ex.core ? 3 : 0) + (ex.id === STARTER[group] ? 2 : 0) + (ex.load === 'weight' ? 1 : 0)
      list.push({ ex, need, best: mine, rank })
    }
    return list.sort((a, b) => b.rank - a.rank || a.ex.title.localeCompare(b.ex.title)).slice(0, 6)
  }, [catalog, profile, best, group, score])
}

function OptionRows({ options }: { options: Option[] }) {
  const push = useNav((s) => s.push)
  return (
    <>
      {options.map((o) => (
        <Row
          key={o.ex.id}
          title={o.ex.title}
          subtitle={`${o.best ? `Dein Bestwert: ${o.best.detail}` : 'Noch nie gemacht'}${o.need.vest && (o.best?.vest || o.need.reps > 15) ? `. Mit Weste: ${o.need.vest.text.replace(/^oder /, '')}` : ''}`}
          right={<span className="num shrink-0 rounded-[10px] bg-[var(--fill)] px-2.5 py-1 text-[14px] font-bold">{o.need.text}</span>}
          onClick={() => push({ name: 'exercise', id: o.ex.id })}
        />
      ))}
    </>
  )
}

/** One muscle group: where you stand and exactly what gets you to the next step. */
export function RankGroupScreen({ group }: { group: RankGroup }) {
  const ranks = useRanks()
  const catalog = useCatalog()
  const g = ranks?.groups.find((x) => x.group === group)
  const score = g?.score ?? 0
  const nextScore = nextStepScore(score)
  const tierScore = nextTierScore(score)
  const nextOpts = useOptions(group, nextScore + 1e-6)
  const tierOpts = useOptions(group, tierScore + 1e-6)
  const t = tierOf(score)
  const elite = t.index >= TIERS.length - 1
  const nextLabel = tierOf(nextScore + 1e-6).label
  const tierLabel = tierOf(tierScore + 1e-6).label
  return (
    <Screen title={GROUP_DE[group]} back="Ränge">
      <div className="mt-2 flex flex-col items-center">
        <Emblem score={score} size={120} glow={score >= 1} />
        <div className="title-round mt-3 text-[32px] font-black" style={{ color: t.color }}>{t.label}</div>
        {!elite && (
          <div className="mt-2 w-56">
            <div className="h-2 overflow-hidden rounded-full bg-[var(--fill)]">
              <div className="h-full rounded-full" style={{ width: `${Math.round((t.index === 0 ? score : (score * 3) % 1) * 100)}%`, background: t.color }} />
            </div>
            <div className="mt-1 text-center text-[13px] text-[color:var(--ink-2)]">Nächste Stufe: <b>{nextLabel}</b></div>
          </div>
        )}
        {g?.bestExercise && <p className="mx-10 mt-2 text-center text-[14px] text-[color:var(--ink-2)]">Bestwert {catalog?.get(g.bestExercise)?.title}: {g.detail}</p>}
        {g?.fadesAt && score > 0 && (
          <p className="mx-10 mt-1 flex items-center gap-1 text-center text-[13px] font-medium text-[color:var(--color-warn,#d97706)]">
            <Hourglass size={13} className="shrink-0" />
            {g.fadesAt <= Date.now() ? 'Sinkt gerade, weil du sie länger nicht trainiert hast' : `Hält bis ${new Date(g.fadesAt).toLocaleDateString('de-CH', { day: 'numeric', month: 'long' })}, ein neuer Bestwert verlängert das`}
          </p>
        )}
      </div>
      {elite ? (
        <Section><p className="px-4 py-4 text-[15px]">Höchste Stufe erreicht. Trainiere die Gruppe weiter, damit sie Elite bleibt.</p></Section>
      ) : (
        <>
          <Section title={`Für ${nextLabel}: schaffe eins davon`} footer="Ein einziger Satz reicht, er zählt sofort nach dem Training. Antippen zeigt die Übung.">
            {nextOpts.length ? <OptionRows options={nextOpts} /> : <p className="px-4 py-4 text-[15px] text-[color:var(--ink-2)]">Mit deinem Equipment gibt es dafür noch keine passende Übung.</p>}
          </Section>
          {tierLabel !== nextLabel && tierOpts.length > 0 && (
            <Section title={`Grosses Ziel: ${tierLabel}`}>
              <OptionRows options={tierOpts} />
            </Section>
          )}
        </>
      )}
    </Screen>
  )
}
