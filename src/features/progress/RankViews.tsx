import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { useMemo } from 'react'
import { useCatalog, useProfile } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { db } from '@/db/db'
import { haptic } from '@/lib/haptics'
import { Screen, Section, cx } from '@/ui'
import { TrendingUp } from 'lucide-react'
import { GROUP_DE, TIERS, computeRanks, stepHint, tierOf, type GroupRank } from './ranks'
import { Emblem } from './Celebration'
import { levelFromXp, totalXp } from './xp'

export function useRanks() {
  const catalog = useCatalog()
  const profile = useProfile()
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  return useMemo(() => (catalog && profile && sessions ? computeRanks(sessions, catalog, profile) : null), [catalog, profile, sessions])
}

/** Kept for compatibility: the emblem is the medal now. */
export function Medal({ score, size = 76 }: { score: number; size?: number }) {
  return <Emblem score={score} size={size} />
}

export function useLevel() {
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  return useMemo(() => levelFromXp(totalXp(sessions ?? [])), [sessions])
}

export function RankCard() {
  const ranks = useRanks()
  const lv = useLevel()
  const hints = useHints()
  const catalog = useCatalog()
  const push = useNav((s) => s.push)
  if (!ranks) return null
  const t = tierOf(ranks.overall)
  const next = TIERS[Math.min(TIERS.length - 1, t.index + 1)]
  return (
    <button onClick={() => { haptic(); push({ name: 'ranks' }) }} className="press mx-4 mt-4 block w-[calc(100%-2rem)] rounded-[22px] bg-[var(--surface)] p-5 text-left shadow-[var(--shadow-soft)]">
      <div className="flex items-center gap-4">
        <Medal score={ranks.overall} />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-medium text-[color:var(--ink-2)]">Dein Rang</div>
          <div className="title-round text-[28px] font-black leading-tight" style={{ color: t.color }}>{t.label}</div>
          {t.index < TIERS.length - 1 && (
            <div className="mt-1.5">
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--fill)]">
                <div className="h-full rounded-full" style={{ width: `${Math.round(t.progress * 100)}%`, background: t.color }} />
              </div>
              <div className="mt-1 text-[12px] text-[color:var(--ink-3)]">{Math.round(t.progress * 100)} % bis {next.name}</div>
            </div>
          )}
        </div>
        <ChevronRight size={20} className="shrink-0 text-[color:var(--ink-3)]" />
      </div>
      <div className="mt-4 flex items-center gap-3 rounded-[12px] bg-[var(--fill)] px-3 py-2">
        <span className="num rounded-[8px] bg-[var(--accent)] px-2 py-0.5 text-[13px] font-black text-white">Lv {lv.level}</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--line)]"><div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${(lv.into / lv.need) * 100}%` }} /></div>
        <span className="num text-[12px] text-[color:var(--ink-3)]">{lv.into}/{lv.need} XP</span>
      </div>
      {hints?.focus && (
        <div className="mt-3 flex items-center gap-2 text-[13px] text-[color:var(--ink-2)]">
          <TrendingUp size={15} className="shrink-0" style={{ color: t.color }} />
          <span className="truncate">Nächstes Ziel: {hints.focus.text} {catalog?.get(hints.focus.exerciseId)?.title}</span>
        </div>
      )}
      <div className="mt-3 grid grid-cols-6 gap-1.5">
        {ranks.groups.map((g) => {
          const gt = tierOf(g.score)
          return (
            <div key={g.group} className="flex flex-col items-center gap-1">
              <span className="h-1.5 w-full rounded-full" style={{ background: g.score > 0 ? gt.color : 'var(--fill)' }} />
              <span className="truncate text-[10px] font-medium text-[color:var(--ink-3)]">{GROUP_DE[g.group].split(' ')[0]}</span>
            </div>
          )
        })}
      </div>
    </button>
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

export function RanksScreen() {
  const ranks = useRanks()
  const catalog = useCatalog()
  const hints = useHints()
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
      <Section title="Muskelgruppen" footer="Berechnet aus deinem besten Satz relativ zum Körpergewicht. Bei Körpergewichtsübungen zählen Wiederholungen und die Schwierigkeit der Variante. Die Ziele gelten für einen einzelnen Satz.">
        {ranks.groups.map((g) => {
          const gt = tierOf(g.score)
          return (
            <div key={g.group} className="flex items-center gap-3 border-b border-[color:var(--line)] px-4 py-3 last:border-b-0">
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
                {hints?.byGroup.get(g.group) && (
                  <div className="mt-0.5 text-[13px] font-medium text-[color:var(--ink-2)]">
                    Für {hints.byGroup.get(g.group)!.next}: {hints.byGroup.get(g.group)!.text}{g.bestExercise ? '' : ` ${catalog?.get(hints.byGroup.get(g.group)!.exerciseId)?.title ?? ''}`}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </Section>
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
