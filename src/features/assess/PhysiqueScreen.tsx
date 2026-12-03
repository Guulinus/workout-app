import { AnimatePresence, motion } from 'motion/react'
import { Camera, Check, ChevronRight, Loader2, RefreshCw, ScanLine, ShieldCheck, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useProfile, useSettings } from '@/app/hooks'
import { db, saveSettings } from '@/db/db'
import { getPose, getPoseImage, nextTimestamp, preload } from '@/features/camera/engine'
import { Guide, drawBody } from './scanParts'
import { AiError, effectiveKey, toDataUrl, visionJson } from '@/features/nutrition/cloudAi'
import { BodyMap } from '@/features/progress/BodyMap'
import { beep, keepAwake, speak, unlockAudio } from '@/lib/device'
import { haptic } from '@/lib/haptics'
import { todayKey, uid } from '@/lib/id'
import type { PhysiqueAi, PhysiqueScan, Settings } from '@/lib/types'
import { Button, Portal, Screen, Section, cx } from '@/ui'
import { toast } from '@/ui/feedback'
import { AREA_DE, LEVEL_DE, analyze, focusFromAreas, measureFront, measureSide, regionLevels, type Area, type FrontMeasure, type Pt, type SideMeasure } from './physique'
import { STATIONS } from './strengthTest'

type Pose = 'front' | 'side' | 'back'
const POSES: { id: Pose; title: string; text: string; optional?: boolean }[] = [
  { id: 'front', title: 'Von vorne', text: 'Gerade hinstellen, Füsse etwas auseinander, Arme leicht vom Körper weg (A-Haltung).' },
  { id: 'side', title: 'Von der Seite', text: 'Seitlich zur Kamera drehen, Arme locker hängen lassen, gerade stehen.' },
  { id: 'back', title: 'Von hinten', text: 'Rücken zur Kamera, Arme leicht vom Körper weg. Zeigt die Rückenbreite.', optional: true },
]

const CM_DE: Record<string, string> = {
  shoulders: 'Schulterbreite',
  waistWidth: 'Taillenbreite',
  hipWidth: 'Hüftbreite',
  armL: 'Oberarm links (Umfang)',
  armR: 'Oberarm rechts (Umfang)',
  forearmL: 'Unterarm links',
  forearmR: 'Unterarm rechts',
  thighL: 'Oberschenkel links',
  thighR: 'Oberschenkel rechts',
  calfL: 'Wade links',
  calfR: 'Wade rechts',
  chestGirth: 'Brustumfang',
  waistGirth: 'Bauchumfang',
  backWidth: 'Rückenbreite',
}

interface Capture {
  front?: FrontMeasure
  side?: SideMeasure
  back?: FrontMeasure
  images: string[]
}

/** Checks the live pose: whole body visible and the right position for this photo. */
function checkPose(lm: Pt[] | undefined, pose: Pose): string | null {
  if (!lm) return 'Stell dich ganz ins Bild, ca. 2–3 m entfernt'
  const v = (i: number) => lm[i]?.visibility ?? 0
  if (v(0) < 0.5 || v(27) < 0.4 || v(28) < 0.4 || lm[0].y < 0.02) return 'Kopf bis Füsse müssen im Bild sein'
  if (Math.max(lm[27].y, lm[28].y) > 0.98) return 'Etwas weiter weg, die Füsse sind am Rand'
  const shoulderW = Math.abs(lm[11].x - lm[12].x)
  if (pose === 'side') return shoulderW > 0.07 ? 'Dreh dich seitlich zur Kamera' : null
  if (shoulderW < 0.08) return pose === 'back' ? 'Rücken gerade zur Kamera drehen' : 'Gerade zur Kamera drehen'
  const armsAway = Math.abs(lm[15].x - lm[23].x) > 0.035 && Math.abs(lm[16].x - lm[24].x) > 0.035
  if (!armsAway) return 'Arme etwas vom Körper weg'
  if (Math.abs(lm[27].x - lm[28].x) < shoulderW * 0.35) return 'Füsse etwas weiter auseinander'
  return null
}

function ScanCamera({ onDone, onClose }: { onDone: (c: Capture) => void; onClose: () => void }) {
  const settings = useSettings()
  const videoRef = useRef<HTMLVideoElement>(null)
  const bgRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null)
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [step, setStep] = useState(0)
  const [hint, setHint] = useState<string | null>('Kamera startet …')
  const [count, setCount] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const cap = useRef<Capture>({ images: [] })
  const okSince = useRef(0)
  /** after a failed photo the hint stays readable for a moment before the next try */
  const pauseUntil = useRef(0)
  /** failed tries for the current photo; from the second one on, small issues are accepted */
  const tries = useRef(0)
  const stepRef = useRef(0)
  stepRef.current = step

  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelled = false
    void keepAwake(true)
    preload('pose', 'poseImage')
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

  // live guidance
  useEffect(() => {
    let stop = false
    let raf = 0
    let lastT = -1
    const loop = async () => {
      if (stop) return
      const v = videoRef.current
      if (v && v.readyState >= 2 && v.currentTime !== lastT && count === null && !busy && performance.now() > pauseUntil.current) {
        lastT = v.currentTime
        try {
          const pl = await getPose()
          if (stop) return
          const lm = pl.detectForVideo(v, nextTimestamp('pose')).landmarks[0] as Pt[] | undefined
          const h = checkPose(lm, POSES[stepRef.current].id)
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
          if (h) okSince.current = 0
          else if (!okSince.current) okSince.current = now
          else if (now - okSince.current > 1200) {
            okSince.current = 0
            startCountdown()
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
  }, [count, busy])

  const startCountdown = () => {
    let n = 3
    setCount(n)
    beep(660, 120, settings.sounds)
    const t = setInterval(() => {
      n--
      if (n > 0) {
        setCount(n)
        beep(660, 120, settings.sounds)
      } else {
        clearInterval(t)
        setCount(null)
        void shoot()
      }
    }, 1000)
  }

  const shoot = async () => {
    const v = videoRef.current
    if (!v) return
    setBusy(true)
    beep(990, 180, settings.sounds)
    try {
      const c = document.createElement('canvas')
      c.width = v.videoWidth
      c.height = v.videoHeight
      c.getContext('2d')!.drawImage(v, 0, 0)
      const pl = await getPoseImage()
      const res = pl.detect(c)
      const mask = res.segmentationMasks?.[0]
      const lm = res.landmarks[0] as Pt[] | undefined
      if (!mask || !lm) throw new Error('no body')
      const m = { data: Float32Array.from(mask.getAsFloat32Array()), w: mask.width, h: mask.height }
      mask.close()
      const pose = POSES[stepRef.current].id
      if (pose === 'side') cap.current.side = measureSide(m, lm)
      else {
        const f = measureFront(m, lm)
        // one retry with a readable reason; after that the photo is kept and the note shows up in the result
        if (f.warnings.length && tries.current < 1) {
          retry(f.warnings[0])
          return
        }
        cap.current[pose] = f
      }
      cap.current.images.push(toDataUrl(c, 640))
      tries.current = 0
      haptic('medium')
      next()
    } catch {
      retry('Das hat nicht geklappt. Bleib ganz im Bild, gleich nochmal.')
      return
    }
    setBusy(false)
  }

  const retry = (why: string) => {
    tries.current++
    okSince.current = 0
    pauseUntil.current = performance.now() + 3500
    setHint(why)
    speak(why, settings.voice)
    haptic('medium')
    setBusy(false)
  }

  const next = () => {
    if (stepRef.current + 1 >= POSES.length) {
      onDone(cap.current)
      return
    }
    const n = stepRef.current + 1
    setStep(n)
    speak(`${POSES[n].title}. ${POSES[n].text}`, settings.voice)
  }

  const p = POSES[step]
  return (
    <Portal>
      <motion.div className="fixed inset-0 z-[70] overflow-hidden bg-black text-white" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        {/* blurred fill behind the full, uncropped camera image */}
        <video ref={bgRef} playsInline muted autoPlay aria-hidden className={cx('absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl', facing === 'user' && '-scale-x-110')} />
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          onLoadedMetadata={(e) => setDims({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })}
          className={cx('absolute inset-0 h-full w-full object-contain transition-opacity duration-500', facing === 'user' && '-scale-x-100', dims ? 'opacity-100' : 'opacity-0')}
        />
        <canvas ref={canvasRef} className={cx('pointer-events-none absolute inset-0 h-full w-full object-contain', facing === 'user' && '-scale-x-100')} />
        {dims && (
          <svg viewBox={`0 0 ${dims.w} ${dims.h}`} preserveAspectRatio="xMidYMid meet" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
            <Guide pose={p.id} w={dims.w} h={dims.h} />
          </svg>
        )}
        {!dims && <div className="absolute inset-0 grid place-items-center"><Loader2 size={30} className="animate-spin text-white/60" /></div>}
        <div className="pt-safe absolute inset-x-0 top-0 flex items-center justify-between px-4">
          <button onClick={onClose} aria-label="Schliessen" className="press mt-2 grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur"><X size={22} /></button>
          <div className="mt-2 text-center"><div className="text-[13px] text-white/70">Foto {step + 1} von {POSES.length}</div><div className="text-[17px] font-semibold">{p.title}</div></div>
          <button onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')} aria-label="Kamera wechseln" className="press mt-2 grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur"><RefreshCw size={20} /></button>
        </div>
        <AnimatePresence>
          {count !== null && (
            <motion.div key={count} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className="num pointer-events-none absolute inset-0 grid place-items-center text-[150px] font-bold drop-shadow-lg">{count}</motion.div>
          )}
        </AnimatePresence>
        <div className="pb-safe absolute inset-x-0 bottom-0 px-4">
          <div className="mb-4 rounded-[20px] bg-black/60 p-4 backdrop-blur-xl">
            <p className="text-[15px] text-white/90">{p.text}</p>
            <div className={cx('mt-2 flex items-center gap-2 text-[15px] font-semibold', hint ? 'text-[#ffd60a]' : 'text-[#30d158]')}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : hint ? <ScanLine size={16} /> : <Check size={16} />}
              {busy ? 'Wird vermessen …' : hint ?? 'Perfekt, stillhalten …'}
            </div>
            {p.optional && <button onClick={() => onDone(cap.current)} className="press mt-3 w-full text-[15px] font-medium text-white/70">Rückenfoto überspringen</button>}
          </div>
        </div>
      </motion.div>
    </Portal>
  )
}

// ---------------------------------------------------------------------------
const AI_PROMPT = `Du bist ein erfahrener Fitness-Coach. Die Bilder zeigen dieselbe Person von vorne, von der Seite und eventuell von hinten.
Schätze ehrlich und respektvoll ein, wie weit die Muskulatur entwickelt ist. Bewerte jede Gruppe von 1 (kaum entwickelt) bis 5 (sehr stark entwickelt).
Antworte NUR mit JSON, ohne weiteren Text:
{"muscles":{"Brust":0,"Schultern":0,"Arme":0,"Rücken":0,"Bauch":0,"Beine":0,"Waden":0,"Po":0},"bodyFat":"z.B. 15–18 %","strengths":["..."],"weaknesses":["..."],"posture":["..."],"summary":"zwei kurze Sätze auf Deutsch"}`

function parseAi(text: string): Omit<PhysiqueAi, 'model'> | null {
  const a = text.indexOf('{')
  const b = text.lastIndexOf('}')
  if (a < 0 || b <= a) return null
  try {
    const j = JSON.parse(text.slice(a, b + 1)) as Partial<PhysiqueAi>
    if (!j.muscles || typeof j.muscles !== 'object') return null
    const muscles = Object.fromEntries(Object.entries(j.muscles).map(([k, v]) => [k, Math.max(1, Math.min(5, Math.round(Number(v) || 0)))]))
    const list = (x: unknown) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string').slice(0, 4) : [])
    return { muscles, bodyFat: typeof j.bodyFat === 'string' ? j.bodyFat : undefined, strengths: list(j.strengths), weaknesses: list(j.weaknesses), posture: list(j.posture), summary: String(j.summary ?? '') }
  } catch {
    return null
  }
}

export function PhysiqueScreen() {
  const profile = useProfile()
  const settings = useSettings()
  const [scanning, setScanning] = useState(false)
  const [images, setImages] = useState<string[]>([])
  const [aiBusy, setAiBusy] = useState(false)
  const scans = settings.physiqueScans ?? []
  const [openId, setOpenId] = useState<string | null>(null)
  const scan = scans.find((s) => s.id === openId) ?? scans[scans.length - 1]
  const prev = scan ? scans[scans.indexOf(scan) - 1] : undefined

  const done = async (c: Capture) => {
    setScanning(false)
    if (!c.front || !profile) {
      toast('Für den Scan braucht es mindestens das Foto von vorne.')
      return
    }
    const r = analyze({ front: c.front, side: c.side, back: c.back, heightCm: profile.heightCm, sex: profile.sex })
    const s: PhysiqueScan = { id: uid(), date: todayKey(), cm: r.cm, levels: r.levels as Record<string, number>, findings: [...r.warnings, ...r.findings], priorities: r.priorities }
    const cur = (await db.settings.get('app')) as Settings | undefined
    await saveSettings({ physiqueScans: [...(cur?.physiqueScans ?? []), s].slice(-12), physiqueFocus: focusFromAreas(r.priorities as Area[]) })
    setImages(c.images)
    setOpenId(s.id)
    haptic('heavy')
    speak('Scan fertig.', settings.voice)
  }

  const askAi = async () => {
    const key = effectiveKey(settings.openrouterKey)
    if (!key || !scan || !images.length) return
    setAiBusy(true)
    try {
      const ai = await visionJson(images, AI_PROMPT, key, parseAi)
      const cur = (await db.settings.get('app')) as Settings | undefined
      await saveSettings({ physiqueScans: (cur?.physiqueScans ?? []).map((x) => (x.id === scan.id ? { ...x, ai } : x)) })
      setImages([])
      toast('KI-Einschätzung fertig')
    } catch (e) {
      toast(e instanceof AiError ? e.message : 'Die KI-Einschätzung hat nicht geklappt.', 'error')
    }
    setAiBusy(false)
  }

  const focus = (settings.physiqueFocus ?? []).map((f) => STATIONS[f].name)
  useEffect(() => preload('pose', 'poseImage'), [])

  return (
    <Screen title="Körper-Scan" back>
      {!scan && (
        <div className="mx-4 rounded-[18px] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]">
          <p className="text-[15px] leading-snug text-[color:var(--ink-2)]">
            Die Kamera vermisst deinen Körperumriss aus drei Fotos (vorne, Seite, hinten): Schultern, Arme, Beine, Taille und die Symmetrie links und rechts. Daraus siehst du, was schon gut entwickelt ist und wo du ausgleichen solltest. Dein Training passt sich automatisch an.
          </p>
          <p className="mt-2 text-[13px] text-[color:var(--ink-3)]">Tipp: enge Kleidung oder Oberkörper frei, heller Raum, Handy auf Hüfthöhe 2–3 m entfernt. Grösse im Profil muss stimmen.</p>
        </div>
      )}
      <div className="mx-4 mt-4">
        <Button className="w-full" icon={Camera} onClick={() => { unlockAudio(); setScanning(true) }}>{scan ? 'Neuer Scan' : 'Scan starten'}</Button>
        <p className="mt-1.5 flex items-center justify-center gap-1.5 text-[12px] text-[color:var(--ink-3)]"><ShieldCheck size={13} /> Die Fotos werden auf dem Handy vermessen und nicht gespeichert.</p>
      </div>

      {scan && (
        <>
          <Section title={`Scan vom ${new Date(`${scan.date}T12:00:00`).toLocaleDateString('de-CH', { day: 'numeric', month: 'long' })}`} footer="Farbe zeigt, wie weit ein Bereich im Verhältnis zu deiner Grösse entwickelt ist (Richtwerte). Gemessen wird der Umriss, also Muskeln und Fett zusammen.">
            <BodyMap load={regionLevels(scan.levels as Partial<Record<Area, number>>)} max={5} female={profile?.sex === 'female'} describe={(v) => LEVEL_DE[Math.round(v)] || 'Nicht gemessen'} legend={['ausbaufähig', 'stark']} />
          </Section>

          <Section title="Bereiche">
            {(Object.entries(scan.levels) as [Area, number][]).sort((a, b) => a[1] - b[1]).map(([a, lv]) => (
              <div key={a} className="flex items-center gap-3 border-b border-[color:var(--line)] px-4 py-3 last:border-b-0">
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px]">{AREA_DE[a]}</span>
                  <span className="mt-1 flex gap-1">{[1, 2, 3, 4, 5].map((i) => <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i <= lv ? (lv <= 2 ? 'var(--color-sun)' : lv >= 4 ? 'var(--color-sage)' : 'var(--accent)') : 'var(--fill)' }} />)}</span>
                </span>
                <span className="w-28 shrink-0 text-right text-[14px] font-semibold text-[color:var(--ink-2)]">{LEVEL_DE[lv]}</span>
              </div>
            ))}
          </Section>

          <Section title="Ausbalancieren">
            <div className="space-y-2.5 px-4 py-3">
              {scan.findings.map((f, i) => <p key={i} className="text-[15px] leading-snug">{f}</p>)}
              {focus.length > 0 && <p className="text-[15px] font-semibold text-[color:var(--accent)]">Dein Training setzt jetzt den Fokus auf {focus.join(' und ')}: dort gibt es einen Satz mehr.</p>}
            </div>
          </Section>

          {scan.ai ? (
            <Section title="KI-Einschätzung" footer={`Einschätzung von ${scan.ai.model}. Kein medizinischer Befund.`}>
              <div className="px-4 py-3">
                <p className="text-[15px] leading-snug">{scan.ai.summary}</p>
                {scan.ai.bodyFat && <p className="mt-2 text-[14px] text-[color:var(--ink-2)]">Geschätzter Körperfettanteil: <b>{scan.ai.bodyFat}</b></p>}
                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                  {Object.entries(scan.ai.muscles).map(([k, v]) => (
                    <div key={k}><div className="flex justify-between text-[14px]"><span>{k}</span><span className="num font-semibold">{v}/5</span></div><div className="mt-0.5 h-1.5 rounded-full bg-[var(--fill)]"><div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${v * 20}%` }} /></div></div>
                  ))}
                </div>
                {scan.ai.strengths.length > 0 && <p className="mt-3 text-[14px]"><b>Stärken:</b> {scan.ai.strengths.join(', ')}</p>}
                {scan.ai.weaknesses.length > 0 && <p className="mt-1 text-[14px]"><b>Ausbaufähig:</b> {scan.ai.weaknesses.join(', ')}</p>}
                {scan.ai.posture.length > 0 && <p className="mt-1 text-[14px]"><b>Haltung:</b> {scan.ai.posture.join(', ')}</p>}
              </div>
            </Section>
          ) : images.length > 0 && scan.id === scans[scans.length - 1]?.id ? (
            <div className="mx-4 mt-4 rounded-[18px] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]">
              <div className="flex items-center gap-2 text-[16px] font-semibold"><Sparkles size={18} className="text-[color:var(--accent)]" /> Muskeln von der KI einschätzen lassen</div>
              <p className="mt-1 text-[14px] text-[color:var(--ink-2)]">Die KI sieht auf den Fotos, wo schon Muskeln sind, und schätzt den Körperfettanteil. Dafür werden die {images.length} Fotos an OpenRouter geschickt und nicht gespeichert.</p>
              <Button className="mt-3 w-full" icon={aiBusy ? Loader2 : Sparkles} disabled={aiBusy || !effectiveKey(settings.openrouterKey)} onClick={askAi}>{aiBusy ? 'KI schaut sich die Fotos an …' : 'Fotos an die KI senden'}</Button>
            </div>
          ) : null}

          <Section title="Masse (geschätzt)" footer="Umfänge sind aus der Breite im Foto geschätzt, etwa ±10 %. Für den Verlauf zählen vor allem die Veränderungen.">
            {Object.entries(scan.cm).filter(([k]) => CM_DE[k]).map(([k, v]) => {
              const d = prev?.cm[k] !== undefined ? Math.round((v - prev.cm[k]) * 10) / 10 : undefined
              return (
                <div key={k} className="flex items-center justify-between border-b border-[color:var(--line)] px-4 py-2.5 last:border-b-0">
                  <span className="text-[15px]">{CM_DE[k]}</span>
                  <span className="num text-[15px] font-semibold">{v.toFixed(1)} cm{d !== undefined && d !== 0 && <span className={cx('ml-2 text-[13px]', d > 0 ? 'text-[color:var(--color-sage)]' : 'text-[color:var(--ink-3)]')}>{d > 0 ? '+' : ''}{d}</span>}</span>
                </div>
              )
            })}
          </Section>

          {scans.length > 1 && (
            <Section title="Frühere Scans">
              {[...scans].reverse().map((s) => (
                <button key={s.id} onClick={() => setOpenId(s.id)} className={cx('press flex w-full items-center justify-between border-b border-[color:var(--line)] px-4 py-3 text-left last:border-b-0', s.id === scan.id && 'bg-[var(--fill)]')}>
                  <span className="text-[15px]">{new Date(`${s.date}T12:00:00`).toLocaleDateString('de-CH', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  <span className="flex items-center gap-2 text-[14px] text-[color:var(--ink-2)]">Arme {Math.round(((s.cm.armL ?? 0) + (s.cm.armR ?? 0)) / 2)} cm <ChevronRight size={16} /></span>
                </button>
              ))}
            </Section>
          )}
        </>
      )}
      {scanning && <ScanCamera onDone={done} onClose={() => setScanning(false)} />}
    </Screen>
  )
}
