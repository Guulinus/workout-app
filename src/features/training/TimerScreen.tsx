import { Calculator, Pause, Play, RotateCcw } from 'lucide-react'
import { useNav } from '@/app/nav'
import { useEffect, useRef, useState } from 'react'
import { useNow, useSettings } from '@/app/hooks'
import { beep, formatDuration, keepAwake, speak, unlockAudio } from '@/lib/device'
import { Button, Chip, Row, Screen, Section, Stepper, cx } from '@/ui'

interface Config {
  work: number
  rest: number
  rounds: number
}

const PRESETS: { id: string; label: string; text: string; c: Config }[] = [
  { id: 'tabata', label: 'Tabata', text: '20 s Belastung, 10 s Pause, 8 Runden', c: { work: 20, rest: 10, rounds: 8 } },
  { id: 'hiit', label: 'HIIT 40/20', text: '40 s Belastung, 20 s Pause, 10 Runden', c: { work: 40, rest: 20, rounds: 10 } },
  { id: 'emom', label: 'EMOM', text: 'Jede Minute eine Runde, 10 Minuten', c: { work: 60, rest: 0, rounds: 10 } },
  { id: 'circuit', label: 'Zirkel', text: '45 s Belastung, 15 s Wechsel, 12 Runden', c: { work: 45, rest: 15, rounds: 12 } },
]

/** Where are we at second `t` of the workout? */
export function phaseAt(c: Config, t: number): { phase: 'work' | 'rest' | 'done'; round: number; left: number } {
  const cycle = c.work + c.rest
  const total = cycle * c.rounds - c.rest // no rest after the last round
  if (t >= total) return { phase: 'done', round: c.rounds, left: 0 }
  const round = Math.floor(t / cycle) + 1
  const inCycle = t % cycle
  if (inCycle < c.work) return { phase: 'work', round, left: c.work - inCycle }
  return { phase: 'rest', round, left: cycle - inCycle }
}

export function TimerScreen() {
  const push = useNav((n) => n.push)
  const settings = useSettings()
  const [preset, setPreset] = useState('tabata')
  const [c, setC] = useState<Config>(PRESETS[0].c)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [pausedAt, setPausedAt] = useState<number | null>(null)
  const now = useNow(200)
  const lastSecond = useRef(-1)

  const running = startedAt !== null
  const elapsed = running ? ((pausedAt ?? now) - startedAt) / 1000 - 5 : -5 // 5 s get-ready
  const p = elapsed < 0 ? null : phaseAt(c, Math.floor(elapsed))
  const total = (c.work + c.rest) * c.rounds - c.rest

  useEffect(() => {
    if (!running || pausedAt) return
    const sec = Math.floor(elapsed)
    if (sec === lastSecond.current) return
    lastSecond.current = sec
    if (sec < 0) {
      if (sec >= -3) beep(600, 100, settings.sounds)
      return
    }
    const ph = phaseAt(c, sec)
    const prev = sec > 0 ? phaseAt(c, sec - 1) : null
    if (ph.phase === 'done') {
      if (prev?.phase !== 'done') {
        beep(990, 500, settings.sounds)
        speak('Geschafft. Starke Leistung!', settings.voice)
        void keepAwake(false)
      }
      return
    }
    if (!prev || prev.phase !== ph.phase) {
      beep(ph.phase === 'work' ? 990 : 520, 300, settings.sounds)
      speak(ph.phase === 'work' ? (ph.round === c.rounds ? 'Letzte Runde, los' : 'Los') : 'Pause', settings.voice)
    } else if (ph.left <= 3) beep(700, 90, settings.sounds)
  }, [elapsed, running, pausedAt, c, settings.sounds, settings.voice])

  useEffect(() => () => void keepAwake(false), [])

  const start = () => {
    unlockAudio()
    void keepAwake(true)
    lastSecond.current = -99
    setStartedAt(Date.now())
    setPausedAt(null)
  }
  const togglePause = () => {
    if (!startedAt) return
    if (pausedAt) {
      setStartedAt(startedAt + (Date.now() - pausedAt))
      setPausedAt(null)
    } else setPausedAt(Date.now())
  }
  const reset = () => {
    setStartedAt(null)
    setPausedAt(null)
    void keepAwake(false)
  }

  const color = !p ? 'var(--color-sun)' : p.phase === 'work' ? 'var(--color-ember)' : p.phase === 'rest' ? 'var(--color-sky)' : 'var(--color-sage)'
  const big = !running ? formatDuration(total) : elapsed < 0 ? String(Math.ceil(-elapsed)) : p!.phase === 'done' ? 'Fertig' : String(p!.left)
  const label = !running ? 'Gesamtdauer' : elapsed < 0 ? 'Bereit machen' : p!.phase === 'work' ? 'Belastung' : p!.phase === 'rest' ? 'Pause' : 'Geschafft'

  return (
    <Screen title="Intervall-Timer" back="Training">
      <section className="mx-4 mt-2 flex flex-col items-center rounded-[24px] p-6 text-white transition-colors duration-300" style={{ background: running ? color : 'var(--ink)' }}>
        <div className={cx('text-[17px] font-semibold opacity-90', !running && 'text-[color:var(--bg)]')}>{label}</div>
        <div className={cx('num text-[96px] font-bold leading-none', !running && 'text-[color:var(--bg)]')}>{big}</div>
        {running && p && p.phase !== 'done' && <div className="num mt-1 text-[17px] font-semibold opacity-90">Runde {p.round} von {c.rounds}</div>}
        {running && (
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/25">
            <div className="h-full rounded-full bg-white transition-[width] duration-200" style={{ width: `${Math.max(0, Math.min(100, (elapsed / total) * 100))}%` }} />
          </div>
        )}
      </section>

      <div className="mx-4 mt-4 flex gap-2">
        {!running ? (
          <Button className="flex-1" icon={Play} onClick={start}>Start</Button>
        ) : (
          <>
            <Button className="flex-1" icon={pausedAt ? Play : Pause} onClick={togglePause}>{pausedAt ? 'Weiter' : 'Pause'}</Button>
            <Button variant="tinted" icon={RotateCcw} onClick={reset} aria-label="Zurücksetzen">{''}</Button>
          </>
        )}
      </div>

      {!running && (
        <>
          <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto px-4">
            {PRESETS.map((pr) => (
              <Chip key={pr.id} active={preset === pr.id} onClick={() => { setPreset(pr.id); setC(pr.c) }}>{pr.label}</Chip>
            ))}
          </div>
          <p className="mx-5 mt-2 text-[14px] text-[color:var(--ink-2)]">{PRESETS.find((x) => x.id === preset)?.text ?? 'Eigene Einstellung'}</p>
          <Section>
            <div className="flex min-h-[52px] items-center justify-between border-b border-[color:var(--line)] px-4"><span>Belastung</span><Stepper value={c.work} step={5} min={5} max={300} format={(v) => `${v} s`} onChange={(v) => { setPreset('custom'); setC({ ...c, work: v }) }} /></div>
            <div className="flex min-h-[52px] items-center justify-between border-b border-[color:var(--line)] px-4"><span>Pause</span><Stepper value={c.rest} step={5} min={0} max={300} format={(v) => `${v} s`} onChange={(v) => { setPreset('custom'); setC({ ...c, rest: v }) }} /></div>
            <div className="flex min-h-[52px] items-center justify-between px-4"><span>Runden</span><Stepper value={c.rounds} min={1} max={50} onChange={(v) => { setPreset('custom'); setC({ ...c, rounds: v }) }} /></div>
          </Section>
          <p className="mx-6 mt-3 text-center text-[13px] text-[color:var(--ink-3)]">Mit Tönen und Ansagen. Der Bildschirm bleibt an, solange der Timer läuft.</p>
          <Section>
            <Row icon={Calculator} iconColor="var(--color-sky)" title="Rechner" subtitle="Maximalkraft (1RM) und Hantelscheiben" chevron onClick={() => push({ name: 'tools' })} />
          </Section>
        </>
      )}
    </Screen>
  )
}
