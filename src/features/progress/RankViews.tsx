import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { useMemo } from 'react'
import { useCatalog, useProfile } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { db } from '@/db/db'
import { haptic } from '@/lib/haptics'
import { Screen, Section, cx } from '@/ui'
import { GROUP_DE, TIERS, computeRanks, tierOf } from './ranks'

export function useRanks() {
  const catalog = useCatalog()
  const profile = useProfile()
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  return useMemo(() => (catalog && profile && sessions ? computeRanks(sessions, catalog, profile) : null), [catalog, profile, sessions])
}

/** Medal: tier colour ring with the tier name. */
export function Medal({ score, size = 76 }: { score: number; size?: number }) {
  const t = tierOf(score)
  const r = size / 2 - 5
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={t.color} strokeOpacity={0.2} strokeWidth={6} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={t.color} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${c * t.progress} ${c}`} />
      </svg>
      <div className="grid place-items-center rounded-full" style={{ width: size - 22, height: size - 22, background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${t.color} 55%, white), ${t.color} 60%, color-mix(in srgb, ${t.color} 60%, black))` }}>
        <span className="num text-[13px] font-black text-black/70">{t.index === 0 ? '–' : ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][t.index]}</span>
      </div>
    </div>
  )
}

export function RankCard() {
  const ranks = useRanks()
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
          <div className="title-round text-[28px] font-bold leading-tight" style={{ color: t.color }}>{t.name}</div>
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
      <div className="mt-4 grid grid-cols-6 gap-1.5">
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

export function RanksScreen() {
  const ranks = useRanks()
  const catalog = useCatalog()
  if (!ranks) return <Screen title="Ränge" back>{null}</Screen>
  const t = tierOf(ranks.overall)
  return (
    <Screen title="Ränge" back>
      <div className="mt-2 flex flex-col items-center">
        <Medal score={ranks.overall} size={120} />
        <div className="title-round mt-3 text-[34px] font-bold" style={{ color: t.color }}>{t.name}</div>
        <p className="mx-10 mt-1 text-center text-[14px] text-[color:var(--ink-2)]">Durchschnitt aller sechs Muskelgruppen. Wer eine Gruppe auslässt, steigt langsamer auf.</p>
      </div>
      <Section title="Muskelgruppen" footer="Berechnet aus deinem besten Satz relativ zum Körpergewicht. Bei Körpergewichtsübungen zählen Wiederholungen und die Schwierigkeit der Variante.">
        {ranks.groups.map((g) => {
          const gt = tierOf(g.score)
          return (
            <div key={g.group} className="flex items-center gap-3 border-b border-[color:var(--line)] px-4 py-3 last:border-b-0">
              <Medal score={g.score} size={44} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[16px] font-semibold">{GROUP_DE[g.group]}</span>
                  <span className="text-[14px] font-semibold" style={{ color: gt.color }}>{gt.name}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--fill)]">
                  <div className="h-full rounded-full" style={{ width: `${Math.round((gt.index === TIERS.length - 1 ? 1 : gt.progress) * 100)}%`, background: gt.color }} />
                </div>
                <div className="mt-1 truncate text-[12px] text-[color:var(--ink-3)]">
                  {g.bestExercise ? `${catalog?.get(g.bestExercise)?.title ?? ''}: ${g.detail}` : 'Noch nicht trainiert'}
                </div>
              </div>
            </div>
          )
        })}
      </Section>
      <Section title="Stufen">
        <div className="flex flex-wrap gap-2 p-4">
          {TIERS.map((x, i) => (
            <span key={x.name} className={cx('rounded-full px-3 py-1 text-[13px] font-semibold', i === t.index ? 'text-black' : '')} style={{ background: i === t.index ? x.color : `color-mix(in srgb, ${x.color} 18%, transparent)`, color: i === t.index ? undefined : x.color }}>{x.name}</span>
          ))}
        </div>
      </Section>
    </Screen>
  )
}
