import { AnimatePresence, motion } from 'motion/react'
import { Camera, Check, ChevronRight, Gauge, SkipForward, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useCatalog, useProfile, useSettings } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { db, saveSettings } from '@/db/db'
import { SKILLS } from '@/data/skills'
import { CameraCounter } from '@/features/camera/LazyCamera'
import { ExerciseImage } from '@/features/exercises/ExerciseImage'
import { beep, keepAwake, speak } from '@/lib/device'
import { haptic } from '@/lib/haptics'
import { todayKey, uid } from '@/lib/id'
import type { SessionExercise, Settings } from '@/lib/types'
import { Button, Portal, Screen, Section, Stepper, cx } from '@/ui'
import { toast } from '@/ui/feedback'
import { adaptPlan, experienceFrom, focusFrom, levelTarget, skillTips, stationScore, stationsFor, summarize, type Station, type StationResult, type TestLevel, type TestSummary } from './strengthTest'

const levelText = (l: TestLevel) => `${l.seconds ? `${l.seconds} Sekunden` : `${l.reps} ${l.reps === 1 ? 'Wiederholung' : 'Wiederholungen'}`}${l.side ? ' pro Seite' : ''}`
const EXP_DE = { beginner: 'Einsteiger', intermediate: 'Fortgeschritten', advanced: 'Erfahren' } as const

type Phase = 'intro' | 'level' | 'fail' | 'rest' | 'done'

/** Progress of a running test, kept on the device so closing the app does not lose it. */
interface Saved {
  si: number
  li: number
  results: StationResult[]
  done: { ex: string; reps: number; seconds?: number }[]
  startedAt: number
  savedAt: number
}
const SAVE_KEY = 'forge-strength-test'
function loadSaved(): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Saved | null
    // older than 2 days: start fresh
    return s && Date.now() - s.savedAt < 2 * 86400000 ? s : null
  } catch {
    return null
  }
}
const clearSaved = () => localStorage.removeItem(SAVE_KEY)

export function StrengthTestScreen() {
  const profile = useProfile()
  const settings = useSettings()
  const catalog = useCatalog()
  const pop = useNav((s) => s.pop)
  const push = useNav((s) => s.push)
  const stations = useMemo(() => stationsFor(profile?.equipment ?? []), [profile?.equipment])
  const [phase, setPhase] = useState<Phase>('intro')
  const [si, setSi] = useState(0)
  const [li, setLi] = useState(0)
  const [results, setResults] = useState<StationResult[]>([])
  const [done, setDone] = useState<{ ex: string; reps: number; seconds?: number }[]>([])
  const [failValue, setFailValue] = useState(0)
  const [restEnd, setRestEnd] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [cam, setCam] = useState(false)
  const [startedAt, setStartedAt] = useState(Date.now())
  const [saved, setSaved] = useState<Saved | null>(() => loadSaved())
  const [summary, setSummary] = useState<{ s: TestSummary; changes: string[] } | null>(null)
  const last = settings.strengthTests?.[settings.strengthTests.length - 1]

  const st: Station | undefined = stations[si]
  const lvl = st?.levels[li]
  const ex = lvl ? catalog?.get(lvl.ex) : undefined

  useEffect(() => {
    if (phase === 'intro' || phase === 'done') return
    void keepAwake(true)
    return () => void keepAwake(false)
  }, [phase])

  // save the progress after every step
  useEffect(() => {
    if (phase === 'intro' || phase === 'done') return
    const s: Saved = { si, li, results, done, startedAt, savedAt: Date.now() }
    localStorage.setItem(SAVE_KEY, JSON.stringify(s))
    setSaved(s)
  }, [phase, si, li, results, done, startedAt])

  const begin = (resume: Saved | null) => {
    setSi(resume?.si ?? 0)
    setLi(resume?.li ?? 0)
    setResults(resume?.results ?? [])
    setDone(resume?.done ?? [])
    setStartedAt(resume?.startedAt ?? Date.now())
    if (!resume) clearSaved()
    setPhase('level')
  }

  // rest countdown
  useEffect(() => {
    if (phase !== 'rest') return
    const t = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= restEnd) {
        clearInterval(t)
        beep(990, 220, settings.sounds)
        setPhase('level')
      }
    }, 250)
    return () => clearInterval(t)
  }, [phase, restEnd, settings.sounds])

  const rest = (sec: number) => {
    setRestEnd(Date.now() + sec * 1000)
    setNow(Date.now())
    setPhase('rest')
  }

  const nextStation = (res: StationResult[]) => {
    if (si + 1 >= stations.length) {
      void finish(res)
      return
    }
    setSi(si + 1)
    setLi(0)
    rest(60)
  }

  const pass = (value?: number) => {
    if (!st || !lvl) return
    haptic('medium')
    setDone((d) => [...d, { ex: lvl.ex, reps: lvl.reps ?? 0, seconds: lvl.seconds ?? undefined, ...(value !== undefined ? (lvl.seconds ? { seconds: value } : { reps: value }) : {}) }])
    if (li + 1 >= st.levels.length) {
      const res = [...results, { station: st.id, passed: li, value: 0, levels: st.levels.length }]
      setResults(res)
      toast(`${st.name}: höchste Stufe geschafft!`)
      nextStation(res)
      return
    }
    speak('Geschafft. Kurze Pause, dann wird es schwerer.', settings.voice)
    setLi(li + 1)
    rest(li >= 3 ? 90 : 60)
  }

  const fail = (value: number) => {
    if (!st || !lvl) return
    if (value > 0) setDone((d) => [...d, { ex: lvl.ex, reps: lvl.seconds ? 0 : value, seconds: lvl.seconds ? value : undefined }])
    const res = [...results, { station: st.id, passed: li - 1, value, levels: st.levels.length }]
    setResults(res)
    nextStation(res)
  }

  const skip = () => {
    if (!st) return
    nextStation(results)
  }

  async function finish(res: StationResult[]) {
    clearSaved()
    setSaved(null)
    const s = summarize(res, stations, todayKey())
    // save the sets as a normal session: ranks, records and XP update by themselves
    const byEx = new Map<string, SessionExercise>()
    for (const d of done) {
      const e = byEx.get(d.ex) ?? { exerciseId: d.ex, target: { exerciseId: d.ex, sets: 1, repMin: d.reps, repMax: d.reps, seconds: d.seconds, restSec: 60 }, sets: [] }
      e.sets.push({ reps: d.reps, seconds: d.seconds, done: true })
      byEx.set(d.ex, e)
    }
    if (byEx.size) await db.sessions.put({ id: uid(), dayName: 'Stärketest', startedAt, endedAt: Date.now(), exercises: [...byEx.values()] })

    // adapt the app: plan variations, experience level and focus
    let changes: string[] = []
    const plan = await db.plans.where('active').equals(1).first()
    if (plan && catalog) {
      const r = adaptPlan(plan, res, stations, catalog)
      changes = r.changes
      if (changes.length) await db.plans.put(r.plan)
    }
    const prof = await db.profile.get('me')
    if (prof) await db.profile.put({ ...prof, experience: experienceFrom(s.score) })
    const cur = (await db.settings.get('app')) as Settings | undefined
    await saveSettings({ strengthTests: [...(cur?.strengthTests ?? []), s].slice(-10), focus: focusFrom(res, stations) })
    setSummary({ s, changes })
    setPhase('done')
    haptic('heavy')
    speak('Test beendet. Stark gemacht!', settings.voice)
  }

  // ------------------------------------------------------------------ views
  if (phase === 'intro') {
    return (
      <Screen title="Stärketest" back>
        <div className="mx-4 flex items-start gap-3 rounded-[18px] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-[color:var(--accent)]"><Gauge size={22} /></span>
          <p className="text-[15px] leading-snug text-[color:var(--ink-2)]">
            Fünf Stationen. Jede Stufe ist schwerer als die vorige: zuerst einfache Varianten, dann schwierigere oder mehr Wiederholungen. Du gehst so weit, bis es nicht mehr sauber geht. Danach passt die App deinen Plan, deinen Fokus und die Skill-Tipps an. Dauer etwa 20–30 Minuten.
          </p>
        </div>
        <Section title="Stationen">
          {stations.map((s) => (
            <div key={s.id} className="flex items-center justify-between border-b border-[color:var(--line)] px-4 py-3 last:border-b-0">
              <span><span className="block text-[16px] font-semibold">{s.name}</span><span className="text-[13px] text-[color:var(--ink-3)]">{s.what}, {s.levels.length} Stufen</span></span>
              {last && <span className="num text-[14px] font-semibold text-[color:var(--ink-2)]">{(() => { const r = last.results.find((x) => x.station === s.id); return r ? `${stationScore(r, s)} %` : '–' })()}</span>}
            </div>
          ))}
        </Section>
        <p className="mx-6 mt-2 text-center text-[13px] text-[color:var(--ink-3)]">Gut aufwärmen. Nur saubere Wiederholungen zählen. Bei Schmerzen sofort aufhören.</p>
        {saved ? (
          <div className="mx-4 mt-4 space-y-2">
            <Button className="w-full" onClick={() => begin(saved)}>Weitermachen: {stations[saved.si]?.name}, Stufe {saved.li + 1}</Button>
            <Button variant="tinted" className="w-full" onClick={() => begin(null)}>Neu beginnen</Button>
          </div>
        ) : (
          <div className="mx-4 mt-4"><Button className="w-full" onClick={() => begin(null)}>{last ? 'Test wiederholen' : 'Test starten'}</Button></div>
        )}
        {last && <p className="mx-6 mt-2 text-center text-[13px] text-[color:var(--ink-3)]">Letzter Test am {new Date(`${last.date}T12:00:00`).toLocaleDateString('de-CH')}: {last.score} von 100.</p>}
      </Screen>
    )
  }

  if (phase === 'done' && summary) {
    const tips = skillTips(summary.s.results).map((id) => SKILLS.find((s) => s.id === id)!).filter(Boolean)
    const focus = focusFrom(summary.s.results, stations)
    return (
      <Screen title="Dein Ergebnis" back>
        <div className="mt-2 flex flex-col items-center">
          <motion.div initial={{ transform: 'translate3d(0px, 0px, 0) scale(0.6) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} transition={{ type: 'spring', damping: 12 }} className="grid h-36 w-36 place-items-center rounded-full" style={{ background: `conic-gradient(var(--accent) ${summary.s.score * 3.6}deg, var(--fill) 0)` }}>
            <div className="grid h-[118px] w-[118px] place-items-center rounded-full bg-[var(--bg)]">
              <span className="num text-[44px] font-black">{summary.s.score}</span>
            </div>
          </motion.div>
          <div className="mt-2 text-[17px] font-semibold">Niveau: {EXP_DE[experienceFrom(summary.s.score)]}</div>
        </div>
        <Section title="Stationen">
          {summary.s.results.map((r) => {
            const s = stations.find((x) => x.id === r.station)!
            const sc = stationScore(r, s)
            const reached = r.passed >= 0 ? s.levels[r.passed] : undefined
            return (
              <div key={r.station} className="border-b border-[color:var(--line)] px-4 py-3 last:border-b-0">
                <div className="flex items-baseline justify-between"><span className="text-[16px] font-semibold">{s.name}{focus.includes(r.station) && <span className="ml-2 text-[12px] font-semibold text-[color:var(--accent)]">Fokus</span>}</span><span className="num text-[15px] font-semibold">{sc} %</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--fill)]"><motion.div className="h-full rounded-full bg-[var(--accent)]" initial={{ width: 0 }} animate={{ width: `${sc}%` }} transition={{ duration: 0.8 }} /></div>
                <div className="mt-1 text-[13px] text-[color:var(--ink-3)]">{reached ? `Geschafft: ${catalog?.get(reached.ex)?.title}, ${levelText(reached)}` : 'Erste Stufe noch nicht geschafft'}</div>
              </div>
            )
          })}
        </Section>
        <Section title="So passt sich die App an">
          <div className="space-y-2 px-4 py-3 text-[15px]">
            <div className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-[color:var(--color-sage)]" />Niveau im Profil auf „{EXP_DE[experienceFrom(summary.s.score)]}“ gesetzt.</div>
            {focus.length > 0 && <div className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-[color:var(--color-sage)]" />Fokus auf {focus.map((f) => stations.find((s) => s.id === f)?.name).join(' und ')}: dort gibt es im Training einen Satz mehr.</div>}
            {summary.changes.length > 0 ? (
              <div className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-[color:var(--color-sage)]" /><span>Plan angepasst: {summary.changes.join(', ')}.</span></div>
            ) : (
              <div className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-[color:var(--color-sage)]" />Deine Übungen im Plan passen schon zu deinem Niveau.</div>
            )}
            <div className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-[color:var(--color-sage)]" />Ränge und Rekorde sind mit den Test-Sätzen aktualisiert.</div>
          </div>
        </Section>
        {tips.length > 0 && (
          <Section title="Passende Skills für dich">
            {tips.map((s) => (
              <button key={s.id} onClick={() => push({ name: 'skill', id: s.id })} className="press flex w-full items-center justify-between border-b border-[color:var(--line)] px-4 py-3 text-left last:border-b-0">
                <span><span className="block text-[16px] font-semibold">{s.name}</span><span className="text-[13px] text-[color:var(--ink-3)]">{s.tagline}</span></span>
                <ChevronRight size={18} className="text-[color:var(--ink-3)]" />
              </button>
            ))}
          </Section>
        )}
        <div className="mx-4 mt-4"><Button className="w-full" onClick={pop}>Fertig</Button></div>
      </Screen>
    )
  }

  if (!st || !lvl) return null
  const left = Math.max(0, Math.ceil((restEnd - now) / 1000))

  return (
    <Portal>
    <div className="fixed inset-0 z-[65] flex flex-col bg-[var(--bg)]">
      <header className="pt-safe flex items-center justify-between px-3">
 <button onClick={() => { setPhase('intro'); toast('Zwischenstand gespeichert. Du kannst später weitermachen.') }} aria-label="Test pausieren" className="press mt-2 grid h-10 w-10 place-items-center rounded-full bg-[var(--fill)]"><X size={20} /></button>
        <div className="mt-2 text-center">
          <div className="text-[13px] text-[color:var(--ink-2)]">Station {si + 1} von {stations.length}</div>
          <div className="text-[17px] font-semibold">{st.name}</div>
        </div>
        <button onClick={skip} className="press mt-2 px-2 text-[15px] font-medium text-[color:var(--accent)]">Überspringen</button>
      </header>
      <div className="mx-6 mt-3 flex gap-1">
        {st.levels.map((_, i) => <span key={i} className={cx('h-1.5 flex-1 rounded-full transition-colors', i < li ? 'bg-[var(--color-sage)]' : i === li ? 'bg-[var(--accent)]' : 'bg-[var(--fill)]')} />)}
      </div>

      <AnimatePresence mode="wait">
        {phase === 'rest' ? (
          <motion.div key="rest" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="text-[17px] text-[color:var(--ink-2)]">Pause</div>
            <div className="num text-[96px] font-bold leading-none">{left}</div>
            <div className="mt-4 text-[17px]">Als Nächstes: <b>{ex?.title}</b></div>
            <div className="text-[15px] text-[color:var(--ink-2)]">Stufe {li + 1}: {levelText(lvl)}</div>
            <div className="mt-8 flex gap-3">
              <Button variant="tinted" onClick={() => setRestEnd((e) => e + 15000)}>+15 s</Button>
              <Button icon={SkipForward} onClick={() => setRestEnd(Date.now())}>Weiter</Button>
            </div>
          </motion.div>
        ) : phase === 'fail' ? (
          <motion.div key="fail" initial={{ transform: 'translate3d(0px, 10px, 0) scale(1) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="text-[22px] font-bold">Gut gekämpft!</div>
            <p className="mt-1 text-[15px] text-[color:var(--ink-2)]">Wie viel hast du bei {ex?.title} geschafft?</p>
            <div className="mt-6"><Stepper value={failValue} min={0} max={levelTarget(lvl) - 1} format={(v) => `${v} ${lvl.seconds ? 's' : 'Wdh.'}`} onChange={setFailValue} /></div>
            <Button className="mt-8 w-full max-w-xs" onClick={() => fail(failValue)}>Station abschliessen</Button>
          </motion.div>
        ) : (
          <motion.div key={`${si}-${li}`} initial={{ transform: 'translate3d(30px, 0px, 0) scale(1) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} exit={{ transform: 'translate3d(-30px, 0px, 0) scale(1) rotate(0deg)', opacity: 0 }} className="scroll-area flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-4">
            {ex && <ExerciseImage ex={ex} animate className="aspect-[3/2] w-full" rounded="rounded-[20px]" />}
            <div className="mt-4 text-[13px] font-medium text-[color:var(--ink-2)]">Stufe {li + 1} von {st.levels.length}</div>
            <h2 className="title-round text-[28px] font-bold leading-tight">{ex?.title}</h2>
            <div className="num mt-1 text-[20px] font-semibold text-[color:var(--accent)]">{levelText(lvl)}</div>
            {ex?.stepsDe?.[0] && <p className="mt-2 text-[15px] text-[color:var(--ink-2)]">{ex.stepsDe.slice(0, 2).join(' ')}</p>}
            <div className="mt-auto space-y-2 pb-[calc(20px+var(--safe-bottom))] pt-4">
              <Button className="w-full" icon={Camera} onClick={() => setCam(true)}>Mit Kamera {lvl.seconds ? 'messen' : 'zählen'}</Button>
              <div className="flex gap-2">
                <Button variant="tinted" className="flex-1" onClick={() => { setFailValue(Math.floor(levelTarget(lvl) / 2)); setPhase('fail') }}>Nicht geschafft</Button>
                <Button variant="tinted" className="flex-1" icon={Check} onClick={() => pass()}>Geschafft</Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {cam && ex && (
        <CameraCounter
          ex={ex}
          target={levelTarget(lvl) * (lvl.side ? 2 : 1)}
          onClose={() => setCam(false)}
          onDone={(r) => {
            setCam(false)
            const value = lvl.seconds ? r.seconds : lvl.side ? Math.floor(r.reps / 2) : r.reps
            if (value >= levelTarget(lvl)) pass(value)
            else {
              setFailValue(Math.min(levelTarget(lvl) - 1, value))
              setPhase('fail')
            }
          }}
        />
      )}
    </div>
    </Portal>
  )
}
