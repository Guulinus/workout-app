import { motion } from 'motion/react'
import { Check, ChevronRight, Loader2, Plus, RefreshCw, ScanLine, ShieldCheck, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useProfile, useSettings } from '@/app/hooks'
import { db, saveSettings } from '@/db/db'
import { getPose, nextTimestamp, preload } from '@/features/camera/engine'
import { beep, keepAwake, speak, unlockAudio } from '@/lib/device'
import { haptic } from '@/lib/haptics'
import { todayKey, uid } from '@/lib/id'
import type { PostureCheck, Settings } from '@/lib/types'
import { Button, Portal, Screen, Section, cx } from '@/ui'
import { toast } from '@/ui/feedback'
import { FIXES, analyzeFront, analyzeSide, averagePose, positionHint, routine, score, scoreLabel, type Finding, type FixId, type P, type View } from './posture'
import { Guide, drawBody } from './scanParts'

const STEPS: { id: View; title: string; text: string }[] = [
  { id: 'side', title: 'Von der Seite', text: 'Seitlich zur Kamera, ganz entspannt hinstellen wie im Alltag. Nicht extra gerade machen, Arme locker hängen lassen.' },
  { id: 'front', title: 'Von vorne', text: 'Gerade zur Kamera, Füsse hüftbreit, Arme locker neben dem Körper. Gewicht auf beide Füsse.' },
]
const FRAMES = 18

interface Shot {
  view: View
  lm: P[]
  aspect: number
  image: string
}

/** Draws the reference lines on the photo: plumb line from the ankle (side), level lines (front). */
function drawLines(c: HTMLCanvasElement, lm: P[], view: View) {
  const ctx = c.getContext('2d')!
  const W = c.width
  const H = c.height
  const px = (i: number) => [lm[i].x * W, lm[i].y * H] as const
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(3, W / 180)
  if (view === 'side') {
    const left = [7, 11, 23, 25, 27].reduce((a, i) => a + (lm[i].visibility ?? 1), 0) >= [8, 12, 24, 26, 28].reduce((a, i) => a + (lm[i].visibility ?? 1), 0)
    const ids = left ? [7, 11, 23, 25, 27] : [8, 12, 24, 26, 28]
    const [ax] = px(ids[4])
    ctx.setLineDash([W / 60, W / 60])
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.beginPath()
    ctx.moveTo(ax, H * 0.04)
    ctx.lineTo(ax, H * 0.98)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = '#30d158'
    ctx.beginPath()
    ids.forEach((i, k) => (k ? ctx.lineTo(...px(i)) : ctx.moveTo(...px(i))))
    ctx.stroke()
    ctx.fillStyle = '#ffd60a'
    for (const i of ids) {
      ctx.beginPath()
      ctx.arc(...px(i), ctx.lineWidth * 1.6, 0, Math.PI * 2)
      ctx.fill()
    }
  } else {
    const pairs: [number, number][] = [[7, 8], [11, 12], [23, 24]]
    ctx.strokeStyle = '#ffd60a'
    for (const [a, b] of pairs) {
      const [x1, y1] = px(a)
      const [x2, y2] = px(b)
      const dx = (x2 - x1) * 0.35
      const dy = (y2 - y1) * 0.35
      ctx.beginPath()
      ctx.moveTo(x1 - dx, y1 - dy)
      ctx.lineTo(x2 + dx, y2 + dy)
      ctx.stroke()
    }
    const mx = ((lm[27].x + lm[28].x) / 2) * W
    ctx.setLineDash([W / 60, W / 60])
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.beginPath()
    ctx.moveTo(mx, H * 0.04)
    ctx.lineTo(mx, H * 0.98)
    ctx.stroke()
    ctx.setLineDash([])
  }
}

function PostureCamera({ onDone, onClose }: { onDone: (shots: Shot[]) => void; onClose: () => void }) {
  const settings = useSettings()
  const videoRef = useRef<HTMLVideoElement>(null)
  const bgRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null)
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [step, setStep] = useState(0)
  const [hint, setHint] = useState<string | null>('Kamera startet …')
  const [progress, setProgress] = useState(0)
  const shots = useRef<Shot[]>([])
  const frames = useRef<P[][]>([])
  const okSince = useRef(0)
  const stepRef = useRef(0)
  stepRef.current = step

  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelled = false
    void keepAwake(true)
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: facing, width: { ideal: 720 }, height: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        stream = s
        for (const v of [videoRef.current, bgRef.current]) {
          if (!v) continue
          v.srcObject = s
          void v.play()
        }
      })
      .catch(() => setHint('Kein Zugriff auf die Kamera. Erlaube ihn in den Einstellungen.'))
    return () => {
      cancelled = true
      stream?.getTracks().forEach((t) => t.stop())
      void keepAwake(false)
    }
  }, [facing])

  useEffect(() => {
    speak(`${STEPS[0].title}. ${STEPS[0].text}`, settings.voice)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    let stop = false
    let raf = 0
    let lastT = -1
    const finishStep = (v: HTMLVideoElement) => {
      const view = STEPS[stepRef.current].id
      const lm = averagePose(frames.current)
      frames.current = []
      const c = document.createElement('canvas')
      const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight))
      c.width = Math.round(v.videoWidth * scale)
      c.height = Math.round(v.videoHeight * scale)
      const ctx = c.getContext('2d')!
      if (facing === 'user') {
        // mirrored like the live view; landmarks are mirrored with it
        ctx.translate(c.width, 0)
        ctx.scale(-1, 1)
      }
      ctx.drawImage(v, 0, 0, c.width, c.height)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      const shown = facing === 'user' ? lm.map((p) => ({ ...p, x: 1 - p.x })) : lm
      drawLines(c, shown, view)
      shots.current.push({ view, lm, aspect: v.videoWidth / v.videoHeight, image: c.toDataURL('image/jpeg', 0.82) })
      beep(990, 180, settings.sounds)
      haptic('medium')
      setProgress(0)
      if (stepRef.current + 1 >= STEPS.length) {
        stop = true
        onDone(shots.current)
        return
      }
      const n = stepRef.current + 1
      stepRef.current = n
      setStep(n)
      speak(`${STEPS[n].title}. ${STEPS[n].text}`, settings.voice)
    }
    const loop = async () => {
      if (stop) return
      const v = videoRef.current
      if (v && v.readyState >= 2 && v.currentTime !== lastT) {
        lastT = v.currentTime
        try {
          const pl = await getPose()
          if (stop) return
          const lm = pl.detectForVideo(v, nextTimestamp('pose')).landmarks[0] as P[] | undefined
          const h = positionHint(lm, STEPS[stepRef.current].id)
          setHint(h)
          const c = canvasRef.current
          if (c) {
            if (c.width !== v.videoWidth) {
              c.width = v.videoWidth
              c.height = v.videoHeight
            }
            drawBody(c, lm, !h)
          }
          const now = performance.now()
          if (h || !lm) {
            okSince.current = 0
            if (frames.current.length) {
              frames.current = []
              setProgress(0)
            }
          } else if (!okSince.current) okSince.current = now
          else if (now - okSince.current > 700) {
            frames.current.push(lm.map((p) => ({ x: p.x, y: p.y, visibility: p.visibility })))
            setProgress(frames.current.length / FRAMES)
            if (frames.current.length >= FRAMES) {
              okSince.current = 0
              finishStep(v)
            }
          }
        } catch {
          /* dropped frame */
        }
      }
      raf = requestAnimationFrame(() => void loop())
    }
    raf = requestAnimationFrame(() => void loop())
    return () => {
      stop = true
      cancelAnimationFrame(raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing])

  const s = STEPS[step]
  const mirror = facing === 'user' && '-scale-x-100'
  return (
    <Portal>
      <motion.div className="fixed inset-0 z-[70] overflow-hidden bg-black text-white" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <video ref={bgRef} playsInline muted autoPlay aria-hidden className={cx('absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl', facing === 'user' && '-scale-x-110')} />
        <video ref={videoRef} playsInline muted autoPlay onLoadedMetadata={(e) => setDims({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })} className={cx('absolute inset-0 h-full w-full object-contain transition-opacity duration-500', mirror, dims ? 'opacity-100' : 'opacity-0')} />
        <canvas ref={canvasRef} className={cx('pointer-events-none absolute inset-0 h-full w-full object-contain', mirror)} />
        {dims && (
          <svg viewBox={`0 0 ${dims.w} ${dims.h}`} preserveAspectRatio="xMidYMid meet" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
            <Guide pose={s.id} w={dims.w} h={dims.h} />
          </svg>
        )}
        {!dims && <div className="absolute inset-0 grid place-items-center"><Loader2 size={30} className="animate-spin text-white/60" /></div>}
        <div className="pt-safe absolute inset-x-0 top-0 flex items-center justify-between px-4">
          <button onClick={onClose} aria-label="Schliessen" className="press mt-2 grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur"><X size={22} /></button>
          <div className="mt-2 text-center"><div className="text-[13px] text-white/70">Schritt {step + 1} von {STEPS.length}</div><div className="text-[17px] font-semibold">{s.title}</div></div>
          <button onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')} aria-label="Kamera wechseln" className="press mt-2 grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur"><RefreshCw size={20} /></button>
        </div>
        <div className="pb-safe absolute inset-x-0 bottom-0 px-4">
          <div className="mb-4 rounded-[20px] bg-black/60 p-4 backdrop-blur-xl">
            <p className="text-[15px] text-white/90">{s.text}</p>
            <div className={cx('mt-2 flex items-center gap-2 text-[15px] font-semibold', hint ? 'text-[#ffd60a]' : 'text-[#30d158]')}>
              {hint ? <ScanLine size={16} /> : <Check size={16} />}
              {hint ?? (progress > 0 ? 'Wird gemessen, ganz ruhig bleiben …' : 'Perfekt, ruhig stehen bleiben …')}
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-[#30d158] transition-[width] duration-150" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            {step === 1 && <button onClick={() => onDone(shots.current)} className="press mt-3 w-full text-[15px] font-medium text-white/70">Nur Seitenansicht auswerten</button>}
          </div>
        </div>
      </motion.div>
    </Portal>
  )
}

function ScoreRing({ value }: { value: number }) {
  const r = 52
  const c = 2 * Math.PI * r
  const color = value >= 75 ? 'var(--color-sage)' : value >= 55 ? 'var(--color-sun)' : 'var(--color-ember)'
  return (
    <div className="relative grid h-[128px] w-[128px] shrink-0 place-items-center">
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--fill)" strokeWidth="11" />
        <motion.circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="11" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }} />
      </svg>
      <span className="num text-[38px] font-bold leading-none">{value}</span>
    </div>
  )
}

export function PostureScreen() {
  const profile = useProfile()
  const settings = useSettings()
  const [scanning, setScanning] = useState(false)
  const [images, setImages] = useState<string[]>([])
  const [live, setLive] = useState<Finding[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const checks = settings.postureChecks ?? []
  const check = checks.find((c) => c.id === openId) ?? checks[checks.length - 1]
  const prev = check ? checks[checks.indexOf(check) - 1] : undefined
  const today = todayKey()
  const doneToday = settings.postureDays?.includes(today)
  const hasHabit = settings.habits?.some((h) => h.auto === 'posture')
  useEffect(() => preload('pose'), [])

  const done = async (shots: Shot[]) => {
    setScanning(false)
    const side = shots.find((s) => s.view === 'side')
    if (!side) return
    const front = shots.find((s) => s.view === 'front')
    const findings = [...analyzeSide(side.lm, side.aspect, profile?.heightCm).findings, ...(front ? analyzeFront(front.lm, front.aspect).findings : [])]
    const c: PostureCheck = { id: uid(), date: today, score: score(findings), findings: findings.map((f) => ({ id: f.id, title: f.title, severity: f.severity, value: f.value })), routine: routine(findings) }
    const cur = (await db.settings.get('app')) as Settings | undefined
    await saveSettings({ postureChecks: [...(cur?.postureChecks ?? []), c].slice(-20) })
    setImages(shots.map((s) => s.image))
    setLive(findings)
    setOpenId(c.id)
    haptic('heavy')
    speak(`Haltungs-Check fertig. ${scoreLabel(c.score)}.`, settings.voice)
  }

  const markDone = async () => {
    const cur = (await db.settings.get('app')) as Settings | undefined
    const days = cur?.postureDays ?? []
    if (days.includes(today)) return
    await saveSettings({ postureDays: [...days, today].slice(-120) })
    haptic('medium')
    toast('Haltungs-Übungen für heute erledigt')
  }
  const addHabit = async () => {
    const cur = (await db.settings.get('app')) as Settings | undefined
    await saveSettings({ habits: [...(cur?.habits ?? []), { id: uid(), title: 'Haltungs-Übungen', emoji: '🧍', auto: 'posture', created: today }] })
    toast('Als tägliche Gewohnheit hinzugefügt')
  }

  // details only exist for the check just made; older ones keep the short version
  const details = check && live && check.id === checks[checks.length - 1]?.id ? live : null
  const fixes = (check?.routine ?? []) as FixId[]
  const streakDays = (settings.postureDays ?? []).length

  return (
    <Screen title="Haltung" back>
      {!check && (
        <div className="mx-4 rounded-[18px] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]">
          <p className="text-[15px] leading-snug text-[color:var(--ink-2)]">Die Kamera misst, wie Kopf, Schultern, Becken und Knie übereinander stehen, von der Seite und von vorne. Danach bekommst du eine kurze Tagesroutine mit Übungen genau für deine Haltung.</p>
          <p className="mt-2 text-[13px] text-[color:var(--ink-3)]">Tipp: Handy senkrecht auf Hüfthöhe, 2–3 m entfernt, enge Kleidung. Stell dich hin wie immer, nicht extra gerade.</p>
        </div>
      )}
      <div className="mx-4 mt-4">
        <Button className="w-full" icon={ScanLine} onClick={() => { unlockAudio(); setScanning(true) }}>{check ? 'Neuer Haltungs-Check' : 'Haltungs-Check starten'}</Button>
        <p className="mt-1.5 flex items-center justify-center gap-1.5 text-[12px] text-[color:var(--ink-3)]"><ShieldCheck size={13} /> Alles läuft auf dem Handy, Fotos werden nicht gespeichert.</p>
      </div>

      {check && (
        <>
          <section className="mx-4 mt-4 flex items-center gap-5 rounded-[22px] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)]">
            <ScoreRing value={check.score} />
            <div className="min-w-0 flex-1">
              <div className="text-[20px] font-bold leading-tight">{scoreLabel(check.score)}</div>
              <div className="mt-1 text-[14px] text-[color:var(--ink-2)]">{check.findings.length ? `${check.findings.length} ${check.findings.length === 1 ? 'Punkt' : 'Punkte'} zum Verbessern` : 'Nichts Auffälliges gefunden'}</div>
              {prev && <div className={cx('num mt-1 text-[14px] font-semibold', check.score >= prev.score ? 'text-[color:var(--color-sage)]' : 'text-[color:var(--ink-3)]')}>{check.score >= prev.score ? '+' : ''}{check.score - prev.score} seit {new Date(`${prev.date}T12:00:00`).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' })}</div>}
            </div>
          </section>

          {images.length > 0 && check.id === checks[checks.length - 1]?.id && (
            <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto px-4">
              {images.map((src, i) => <img key={i} src={src} alt={i ? 'Ansicht von vorne mit Linien' : 'Seitenansicht mit Lotlinie'} className="h-64 shrink-0 rounded-[16px] bg-black object-contain" />)}
            </div>
          )}

          {check.findings.length > 0 && (
            <Section title="Was auffällt" footer="Richtwerte aus der Kamera, kein medizinischer Befund. Bei Schmerzen lass dich ärztlich oder physiotherapeutisch beraten.">
              {(details ?? check.findings).map((f) => (
                <div key={f.id} className="border-b border-[color:var(--line)] px-4 py-3 last:border-b-0">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: f.severity === 2 ? 'var(--color-ember)' : 'var(--color-sun)' }} />
                    <span className="flex-1 text-[16px] font-semibold">{f.title}</span>
                    <span className="num text-[14px] text-[color:var(--ink-2)]">{f.value}</span>
                  </div>
                  {'detail' in f && <p className="ml-5 mt-1 text-[14px] leading-snug text-[color:var(--ink-2)]">{(f as Finding).detail}</p>}
                </div>
              ))}
            </Section>
          )}

          <Section title="Deine Tagesroutine" footer={`Etwa 8 Minuten. Am besten täglich, z. B. nach dem Aufstehen.${streakDays ? ` Schon ${streakDays}× gemacht.` : ''}`}>
            {fixes.map((id, i) => (
              <div key={id} className="flex gap-3 border-b border-[color:var(--line)] px-4 py-3 last:border-b-0">
                <span className="num grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--fill)] text-[14px] font-semibold">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2"><span className="text-[16px] font-semibold">{FIXES[id].name}</span><span className="shrink-0 text-[13px] text-[color:var(--ink-3)]">{FIXES[id].dose}</span></div>
                  <p className="mt-0.5 text-[14px] leading-snug text-[color:var(--ink-2)]">{FIXES[id].how}</p>
                </div>
              </div>
            ))}
          </Section>
          <div className="mx-4 mt-3 space-y-2">
            <Button className="w-full" icon={Check} variant={doneToday ? 'tinted' : 'primary'} disabled={doneToday} onClick={markDone}>{doneToday ? 'Heute erledigt' : 'Routine erledigt'}</Button>
            {!hasHabit && <Button className="w-full" variant="plain" icon={Plus} onClick={addHabit}>Als tägliche Gewohnheit</Button>}
          </div>

          {checks.length > 1 && (
            <Section title="Frühere Checks">
              {[...checks].reverse().map((c) => (
                <button key={c.id} onClick={() => setOpenId(c.id)} className={cx('press flex w-full items-center justify-between border-b border-[color:var(--line)] px-4 py-3 text-left last:border-b-0', c.id === check.id && 'bg-[var(--fill)]')}>
                  <span className="text-[15px]">{new Date(`${c.date}T12:00:00`).toLocaleDateString('de-CH', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  <span className="flex items-center gap-2 text-[14px] text-[color:var(--ink-2)]"><span className="num font-semibold">{c.score}</span> <ChevronRight size={16} /></span>
                </button>
              ))}
            </Section>
          )}
        </>
      )}
      {scanning && <PostureCamera onDone={(s) => void done(s)} onClose={() => setScanning(false)} />}
    </Screen>
  )
}
