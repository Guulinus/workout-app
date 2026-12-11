import { Camera, Dumbbell, Flag, Layers, Sparkles, Trophy } from 'lucide-react'
import { useMemo } from 'react'
import { useSessions } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { UNLOCKS } from '@/features/avatar/config'
import type { Session } from '@/lib/types'
import { Row, Screen, Section } from '@/ui'
import { recordCounts } from './stats'
import { XP, levelFromXp, xpForSession } from './xp'

/** XP of your recent workouts (newest first) and what a typical one brings. */
export function levelPlan(sessions: Session[], xp: number) {
  const done = sessions.filter((s) => s.endedAt).sort((a, b) => b.startedAt - a.startedAt)
  const counts = recordCounts(sessions)
  const recent = done.slice(0, 6).map((s) => ({ s, xp: xpForSession(s, [], counts.get(s.id) ?? 0) }))
  // typical workout: median of the last ones, or a normal first workout (4 exercises × 3 sets)
  const sorted = recent.map((r) => r.xp.total).sort((a, b) => a - b)
  const typical = sorted.length ? sorted[Math.floor(sorted.length / 2)] : XP.workout + 12 * XP.set
  const lv = levelFromXp(xp)
  const missing = lv.need - lv.into
  return { lv, missing, typical, workouts: Math.max(1, Math.ceil(missing / Math.max(1, typical))), recent }
}

/** Avatar items unlocked at each level above the current one. */
function upcomingUnlocks(level: number): { level: number; count: number }[] {
  const by = new Map<number, number>()
  for (const group of Object.values(UNLOCKS)) for (const lvl of Object.values(group ?? {})) if (lvl > level) by.set(lvl, (by.get(lvl) ?? 0) + 1)
  return [...by.entries()].sort((a, b) => a[0] - b[0]).slice(0, 3).map(([l, count]) => ({ level: l, count }))
}

/** Your level: how far to the next one, how you get XP and how many workouts that is. */
export function LevelScreen() {
  const sessions = useSessions()
  const push = useNav((s) => s.push)
  const data = useMemo(() => {
    const all = sessions ?? []
    const counts = recordCounts(all)
    const xp = all.filter((s) => s.endedAt).reduce((a, s) => a + xpForSession(s, [], counts.get(s.id) ?? 0).total, 0)
    return { xp, ...levelPlan(all, xp) }
  }, [sessions])
  const { lv, missing, typical, workouts, recent } = data
  const unlocks = upcomingUnlocks(lv.level)
  const date = (t: number) => new Date(t).toLocaleDateString('de-CH', { weekday: 'short', day: 'numeric', month: 'short' })

  return (
    <Screen title="Level" back>
      <section className="mx-4 mt-2 rounded-[22px] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)]">
        <div className="flex items-center gap-4">
          <div className="num grid h-[72px] w-[72px] shrink-0 place-items-center rounded-[20px] bg-[var(--accent)] text-[30px] font-black text-white">{lv.level}</div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-medium text-[color:var(--ink-2)]">Level {lv.level}</div>
            <div className="title-round text-[22px] font-bold leading-tight">Noch {missing} XP bis Level {lv.level + 1}</div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--fill)]">
              <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.round((lv.into / lv.need) * 100)}%` }} />
            </div>
            <div className="num mt-1 text-[12px] text-[color:var(--ink-3)]">{lv.into} / {lv.need} XP, insgesamt {data.xp} XP</div>
          </div>
        </div>
        <p className="mt-4 rounded-[14px] bg-[var(--fill)] px-3.5 py-2.5 text-[15px] leading-snug">
          Ein Training wie deine letzten bringt etwa <b className="num">{typical} XP</b>. Das sind <b>{workouts === 1 ? 'noch 1 Training' : `noch ${workouts} Trainings`}</b> bis Level {lv.level + 1}.
        </p>
      </section>

      <Section title="So sammelst du XP" footer="Mehr Sätze und neue Rekorde bringen am meisten. Jedes Level braucht etwas mehr XP als das letzte.">
        <Row icon={Flag} title="Training abschliessen" value={`+${XP.workout}`} />
        <Row icon={Layers} title="Jeder fertige Satz" value={`+${XP.set}`} />
        <Row icon={Trophy} iconColor="var(--color-sun)" title="Neuer Rekord" subtitle="Mehr Gewicht oder Wiederholungen als je zuvor" value={`+${XP.record}`} />
        <Row icon={Camera} iconColor="var(--color-sky)" title="Satz mit Kamera gezählt" value={`+${XP.cameraSet}`} />
        <Row icon={Dumbbell} iconColor="var(--color-sage)" title="Je 100 kg bewegtes Gewicht" value={`+${XP.volume}`} />
      </Section>

      {unlocks.length > 0 && (
        <Section title="Das schaltest du frei">
          {unlocks.map((u) => (
            <Row key={u.level} icon={Sparkles} title={`Level ${u.level}`} subtitle={`${u.count} ${u.count === 1 ? 'neues Teil' : 'neue Teile'} für deinen Avatar`} chevron onClick={() => push({ name: 'avatar' })} />
          ))}
        </Section>
      )}

      {recent.length > 0 && (
        <Section title="Deine letzten Trainings">
          {recent.map(({ s, xp }) => (
            <Row key={s.id} title={s.dayName} subtitle={`${date(s.startedAt)}: ${xp.parts.map((p) => p.label).join(', ')}`} value={<span className="num font-semibold text-[color:var(--accent)]">+{xp.total}</span>} />
          ))}
        </Section>
      )}
    </Screen>
  )
}
