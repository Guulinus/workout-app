import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'motion/react'
import { Camera, Flag, Trophy } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useCatalog, useSettings } from '@/app/hooks'
import { goTo, useNav } from '@/app/nav'
import { db, saveSettings } from '@/db/db'
import { CameraCounter } from '@/features/camera/CameraCounter'
import { useTargets } from '@/features/nutrition/NutritionScreens'
import { haptic } from '@/lib/haptics'
import { todayKey, uid } from '@/lib/id'
import type { Settings } from '@/lib/types'
import { Button, Row, Screen, Section, Sheet } from '@/ui'
import { toast } from '@/ui/feedback'
import { CHALLENGES, challengeProgress, repKind, type ChallengeDef, type ChallengeProgress } from './challenges'

export interface ChallengeState {
  def: ChallengeDef
  start: string
  p: ChallengeProgress
}

const fmt = (n: number) => n.toLocaleString('de-CH')

/** Active challenges with live progress. Finished ones are moved to the trophy list. */
export function useChallenges(): { active: ChallengeState[]; done: NonNullable<Settings['challengesDone']> } {
  const s = useSettings()
  const catalog = useCatalog()
  const t = useTargets()
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  const food = useLiveQuery(() => db.foodLog.toArray(), [])
  const water = useLiveQuery(() => db.water.toArray(), [])
  const active = useMemo(() => {
    if (!catalog || !sessions || !food || !water) return []
    const data = { sessions, food, water, proteinGoal: t.protein, waterGoal: s.waterGoalMl, kindOf: (id: string) => repKind(catalog.get(id)) }
    return (s.challenges ?? []).flatMap((a) => {
      const def = CHALLENGES.find((c) => c.id === a.id)
      return def ? [{ def, start: a.start, p: challengeProgress(def, a.start, data) }] : []
    })
  }, [catalog, sessions, food, water, s.challenges, t.protein, s.waterGoalMl])

  // move reached goals to the trophy list (once)
  const reached = active.filter((c) => c.p.done).map((c) => c.def.id).join()
  useEffect(() => {
    if (!reached) return
    void (async () => {
      const cur = (await db.settings.get('app')) as Settings | undefined
      if (!cur) return
      const ids = reached.split(',')
      const still = (cur.challenges ?? []).filter((c) => !ids.includes(c.id))
      if (still.length === (cur.challenges ?? []).length) return
      await saveSettings({ challenges: still, challengesDone: [...(cur.challengesDone ?? []), ...ids.map((id) => ({ id, date: todayKey() }))] })
      haptic('heavy')
      for (const id of ids) toast(`Herausforderung geschafft: ${CHALLENGES.find((c) => c.id === id)?.title}`)
    })()
  }, [reached])

  return { active, done: s.challengesDone ?? [] }
}

async function startChallenge(id: string, s: Settings) {
  await saveSettings({ challenges: [...(s.challenges ?? []).filter((c) => c.id !== id), { id, start: todayKey() }] })
  haptic('medium')
  toast('Herausforderung gestartet')
}

async function stopChallenge(id: string, s: Settings) {
  await saveSettings({ challenges: (s.challenges ?? []).filter((c) => c.id !== id) })
}

function Bar({ pct, pace, color }: { pct: number; pace?: number; color: string }) {
  return (
    <div className="relative mt-2.5 h-2.5 overflow-hidden rounded-full bg-[var(--fill)]">
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${Math.max(2, pct * 100)}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
      {pace !== undefined && pace < 1 && <div className="absolute top-0 h-full w-0.5 bg-[var(--ink-3)]" style={{ left: `${pace * 100}%` }} />}
    </div>
  )
}

function statusText(c: ChallengeState): string {
  const { p, def } = c
  if (p.failed) return 'Zeit abgelaufen oder Serie unterbrochen.'
  if (p.today > 0) return `Heute noch ${fmt(p.today)} ${def.unit} für den Plan.`
  if (p.value >= p.pace) return 'Du liegst im Plan. Weiter so!'
  return `Noch ${fmt(p.goal - p.value)} ${def.unit} bis zum Ziel.`
}

/** One active challenge, full size. */
export function ChallengeCard({ c, compact }: { c: ChallengeState; compact?: boolean }) {
  const s = useSettings()
  const catalog = useCatalog()
  const [cam, setCam] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const ex = c.def.exerciseId ? catalog?.get(c.def.exerciseId) : undefined
  const color = c.p.failed ? 'var(--ink-3)' : c.p.value >= c.p.pace ? 'var(--color-sage)' : 'var(--accent)'

  const saveSet = async (reps: number, formScore: number, proofId: string) => {
    if (!ex || reps <= 0) return
    const now = Date.now()
    await db.sessions.put({
      id: uid(),
      dayName: c.def.title,
      startedAt: now - 60000,
      endedAt: now,
      exercises: [{ exerciseId: ex.id, target: { exerciseId: ex.id, sets: 1, repMin: reps, repMax: reps, restSec: 60 }, sets: [{ reps, done: true, camera: true, formScore, proofId }] }],
    })
    toast(`${reps} ${ex.title} gespeichert`)
  }

  return (
    <div className="px-4 py-4">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}><Flag size={19} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[16px] font-semibold">{c.def.title}</span>
            <span className="num shrink-0 text-[14px] text-[color:var(--ink-2)]">{c.p.failed ? 'vorbei' : `noch ${c.p.daysLeft} ${c.p.daysLeft === 1 ? 'Tag' : 'Tage'}`}</span>
          </div>
          <div className="num mt-0.5 text-[14px] text-[color:var(--ink-2)]"><span className="font-semibold text-[color:var(--ink)]">{fmt(c.p.value)}</span> / {fmt(c.p.goal)} {c.def.unit}</div>
        </div>
      </div>
      <Bar pct={c.p.pct} pace={c.p.failed ? undefined : c.p.pace / c.p.goal} color={color} />
      <p className="mt-2 text-[14px] text-[color:var(--ink-2)]">{statusText(c)}</p>
      {!compact && (
        <div className="mt-3 flex gap-2">
          {ex && !c.p.failed && (
            <Button className="flex-1" onClick={() => setCam(true)}><Camera size={18} /> Mit Kamera</Button>
          )}
          <Button variant="tinted" className={ex && !c.p.failed ? '' : 'flex-1'} onClick={() => setConfirm(true)}>{c.p.failed ? 'Entfernen' : 'Beenden'}</Button>
        </div>
      )}
      {cam && ex && (
        <CameraCounter
          ex={ex}
          target={Math.max(10, c.p.today || 20)}
          onClose={() => setCam(false)}
          onDone={(r) => {
            setCam(false)
            void saveSet(r.reps, r.formScore, r.proofId)
          }}
        />
      )}
      <Sheet open={confirm} onClose={() => setConfirm(false)} title={c.p.failed ? 'Herausforderung entfernen?' : 'Herausforderung beenden?'}>
        <p className="px-1 text-[15px] text-[color:var(--ink-2)]">{c.p.failed ? 'Du kannst sie jederzeit neu starten.' : 'Dein Fortschritt geht verloren. Deine Trainings bleiben natürlich gespeichert.'}</p>
        <div className="mt-4 flex gap-2">
          <Button variant="tinted" className="flex-1" onClick={() => setConfirm(false)}>Abbrechen</Button>
          <Button className="flex-1" onClick={async () => { await stopChallenge(c.def.id, s); setConfirm(false) }}>{c.p.failed ? 'Entfernen' : 'Beenden'}</Button>
        </div>
      </Sheet>
    </div>
  )
}

/** Small card for the Today screen. */
export function ChallengeToday() {
  const { active } = useChallenges()
  const first = active.find((c) => !c.p.failed) ?? active[0]
  return (
    <section className="mx-4 mt-4 overflow-hidden rounded-[22px] bg-[var(--surface)] shadow-[var(--shadow-soft)]">
      <button onClick={() => goTo('progress', { name: 'challenges' })} className="press block w-full text-left">
        {first ? (
          <ChallengeCard c={first} compact />
        ) : (
          <div className="flex items-center gap-3 px-4 py-4">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-[color:var(--accent)]"><Flag size={19} /></span>
            <div>
              <div className="text-[16px] font-semibold">Herausforderung starten</div>
              <div className="text-[14px] text-[color:var(--ink-2)]">Zum Beispiel 1000 Liegestütze in 30 Tagen.</div>
            </div>
          </div>
        )}
      </button>
    </section>
  )
}

/** Section for the progress tab. */
export function ChallengeSection() {
  const { active, done } = useChallenges()
  const push = useNav((s) => s.push)
  return (
    <Section title="Herausforderungen">
      {active.map((c) => (
        <button key={c.def.id} onClick={() => push({ name: 'challenges' })} className="press block w-full border-b border-[color:var(--line)] text-left last:border-0">
          <ChallengeCard c={c} compact />
        </button>
      ))}
      <Row icon={Flag} iconColor="var(--accent)" title={active.length ? 'Alle Herausforderungen' : 'Herausforderung starten'} value={done.length ? `${done.length} geschafft` : undefined} chevron onClick={() => push({ name: 'challenges' })} />
    </Section>
  )
}

export function ChallengesScreen() {
  const s = useSettings()
  const { active, done } = useChallenges()
  const available = CHALLENGES.filter((c) => !active.some((a) => a.def.id === c.id))
  const doneCount = (id: string) => done.filter((d) => d.id === id).length
  return (
    <Screen title="Herausforderungen" back="Fortschritt">
      <p className="px-5 text-[15px] text-[color:var(--ink-2)]">Zählt automatisch alles, was du trainierst und einträgst. Der Strich im Balken zeigt, wo du heute sein solltest.</p>
      {active.length > 0 && (
        <Section title="Aktiv">
          {active.map((c) => <div key={c.def.id} className="border-b border-[color:var(--line)] last:border-0"><ChallengeCard c={c} /></div>)}
        </Section>
      )}
      <Section title="Starten">
        {available.map((c) => (
          <Row
            key={c.id}
            title={c.title}
            subtitle={c.text}
            value={doneCount(c.id) ? <span className="flex items-center gap-1 text-[color:var(--color-sun)]"><Trophy size={15} />{doneCount(c.id)}</span> : undefined}
            right={<button onClick={() => void startChallenge(c.id, s)} className="press rounded-full bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] px-3.5 py-1.5 text-[14px] font-semibold text-[color:var(--accent)]">Start</button>}
          />
        ))}
      </Section>
      {done.length > 0 && (
        <Section title="Geschafft">
          {[...done].reverse().map((d, i) => (
            <Row key={d.id + d.date + i} icon={Trophy} iconColor="var(--color-sun)" title={CHALLENGES.find((c) => c.id === d.id)?.title ?? d.id} value={new Date(`${d.date}T12:00:00`).toLocaleDateString('de-CH', { day: 'numeric', month: 'short', year: 'numeric' })} />
          ))}
        </Section>
      )}
    </Screen>
  )
}

