import { toast } from '@/ui/feedback'
import { AnimatePresence, motion } from 'motion/react'
import { Camera, Check, Eye, EyeOff, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useBlackStatusBar, useSettings } from '@/app/hooks'
import { db } from '@/db/db'
import { beep, keepAwake, speak, unlockAudio } from '@/lib/device'
import { uid } from '@/lib/id'
import type { Exercise } from '@/lib/types'
import { Portal, cx } from '@/ui'
import { ISSUES, createAnalyzer, setupHint, type Analyzer, type Output, type PushupMode } from './analyzers'
import { CAM_USED, getFace, getPose, luminance, nextTimestamp, resetModel } from './engine'
import { BONES, type Landmark } from './geometry'
import { openCamera, releaseCamera } from './stream'

export interface CameraResult {
  reps: number
  seconds: number
  formScore: number
  proofId: string
}

type Phase = 'setup' | 'countdown' | 'live' | 'rest'

interface Snap {
  t: number
  canvas: HTMLCanvasElement
}

const SNAP_W = 320
/** localStorage flag: the camera was used before, so preloading it is worth it */

function drawSkeleton(ctx: CanvasRenderingContext2D, lm: Landmark[], w: number, h: number, bad: number[], accent: string) {
  const ok = (i: number) => (lm[i]?.visibility ?? 0) > 0.45
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(3, w / 140)
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 6
  for (const [a, b] of BONES) {
    if (!ok(a) || !ok(b)) continue
    ctx.strokeStyle = bad.includes(a) || bad.includes(b) ? '#ff453a' : accent
    ctx.beginPath()
    ctx.moveTo(lm[a].x * w, lm[a].y * h)
    ctx.lineTo(lm[b].x * w, lm[b].y * h)
    ctx.stroke()
  }
  ctx.shadowBlur = 0
  for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
    if (!ok(i)) continue
    ctx.fillStyle = bad.includes(i) ? '#ff453a' : '#ffffff'
    ctx.beginPath()
    ctx.arc(lm[i].x * w, lm[i].y * h, Math.max(4, w / 110), 0, Math.PI * 2)
    ctx.fill()
  }
}

export function CameraCounter({
  ex,
  target,
  sessionId,
  onDone,
  onClose,
  sets = 1,
  restSec = 90,
  onSet,
}: {
  ex: Exercise
  /** target reps, or seconds for holds */
  target: number
  sessionId?: string
  /** called with the last set */
  onDone: (r: CameraResult) => void
  onClose: () => void
  /** how many sets in a row (the camera keeps running, with a rest in between) */
  sets?: number
  restSec?: number
  /** called for every set except the last one */
  onSet?: (r: CameraResult, index: number) => void
}) {
  const settings = useSettings()
  const cfg = useRef(settings)
  cfg.current = settings
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgRef = useRef<HTMLVideoElement>(null)
  const analyzerRef = useRef<Analyzer | null>(null)
  const phaseRef = useRef<Phase>('setup')
  const snapsRef = useRef<Snap[]>([])
  const proofRef = useRef<{ t: number; blob: Promise<Blob | null> }[]>([])
  const repTimes = useRef<number[]>([])
  const lastCue = useRef(0)
  const [phase, setPhase] = useState<Phase>('setup')
  const [mode, setMode] = useState<PushupMode>('face')
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [count, setCount] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [out, setOut] = useState<Output>({ status: 'searching' })
  const [repScores, setRepScores] = useState<number[]>([])
  const [countdown, setCountdown] = useState(3)
  const [saving, setSaving] = useState(false)
  const [setIdx, setSetIdx] = useState(0)
  const [restEnd, setRestEnd] = useState(0)
  const [restLeft, setRestLeft] = useState(0)
  const lastRepAt = useRef(0)
  const liveSince = useRef(0)
  const autoEnding = useRef(false)
  const finishRef = useRef<() => void>(() => {})
  // coloured flash of the frame per rep (green = clean, yellow = ok, red = form issue)
  const [flash, setFlash] = useState<{ key: number; color: string } | null>(null)

  const isPushup = ex.camera === 'pushup'
  const needsFace = isPushup && mode === 'face'
  const hold = ex.load === 'time'
  const accent = settings.accent

  const [videoOn, setVideoOn] = useState(false)
  // camera image hidden: detection keeps running on the (invisible) video, only the counter shows
  const [hidden, setHidden] = useState(() => localStorage.getItem('forge.camHidden') === '1')
  const toggleHidden = () => {
    const next = !hidden
    setHidden(next)
    localStorage.setItem('forge.camHidden', next ? '1' : '0')
  }
  useEffect(() => localStorage.setItem(CAM_USED, '1'), [])
  // black only while the picture shows; without it the screen looks like the rest of the app
  useBlackStatusBar(!hidden)

  // ---------- camera stream ----------
  // bumped to open the camera again (iOS ends or freezes it when you leave the app)
  const [reopen, setReopen] = useState(0)
  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelled = false
    void keepAwake(true)
    const back = () => {
      if (document.visibilityState !== 'visible' || cancelled) return
      void keepAwake(true)
      if (!stream || !stream.getVideoTracks().some((t) => t.readyState === 'live')) setReopen((n) => n + 1)
      else for (const v of [videoRef.current, bgRef.current]) if (v?.paused) void v.play().catch(() => undefined)
    }
    document.addEventListener('visibilitychange', back)
    openCamera(facing, { width: 640, height: 480 })
      .then((s) => {
        if (cancelled) return releaseCamera(s)
        stream = s
        s.getVideoTracks().forEach((t) => t.addEventListener('ended', back))
        for (const v of [videoRef.current, bgRef.current]) {
          if (!v) continue
          v.srcObject = s
          void v.play()
        }
      })
      .catch((e: Error) => {
        setError(
          e.name === 'NotSupportedError'
            ? 'Die Kamera ist hier nicht verfügbar. Öffne die App über HTTPS oder vom Home-Bildschirm.'
            : e.name === 'NotAllowedError'
            ? 'Kein Zugriff auf die Kamera. Erlaube ihn in den iPhone-Einstellungen unter Safari → Kamera und öffne die App neu.'
            : 'Die Kamera konnte nicht gestartet werden.',
        )
      })
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', back)
      stream?.getVideoTracks().forEach((t) => t.removeEventListener('ended', back))
      releaseCamera(stream)
      void keepAwake(false)
    }
  }, [facing, reopen])

  // ---------- models ----------
  useEffect(() => {
    setLoading(true)
    const p = needsFace ? getFace() : getPose()
    p.then(() => setLoading(false)).catch(() => setError('Die Bewegungserkennung konnte nicht geladen werden. Beim ersten Mal braucht es Internet (ca. 20 MB).'))
  }, [needsFace])

  // ---------- new analyzer when the mode changes ----------
  useEffect(() => {
    analyzerRef.current = createAnalyzer(ex, mode)
  }, [ex, mode])

  // ---------- capture a small composite frame (video + skeleton) for the proof ----------
  const capture = useCallback((t: number) => {
    const v = videoRef.current
    const overlay = canvasRef.current
    if (!v || !overlay || !v.videoWidth) return
    const h = Math.round((SNAP_W * v.videoHeight) / v.videoWidth)
    const recycled = snapsRef.current.length >= 12 ? snapsRef.current.shift()!.canvas : document.createElement('canvas')
    recycled.width = SNAP_W
    recycled.height = h
    const ctx = recycled.getContext('2d')!
    ctx.save()
    if (facing === 'user') {
      ctx.translate(SNAP_W, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(v, 0, 0, SNAP_W, h)
    ctx.drawImage(overlay, 0, 0, SNAP_W, h)
    ctx.restore()
    snapsRef.current.push({ t, canvas: recycled })
  }, [facing])

  const keepProof = useCallback((t: number) => {
    const snaps = snapsRef.current
    if (!snaps.length) return
    const best = snaps.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a))
    const copy = document.createElement('canvas')
    copy.width = best.canvas.width
    copy.height = best.canvas.height
    copy.getContext('2d')!.drawImage(best.canvas, 0, 0)
    proofRef.current.push({ t, blob: new Promise((res) => copy.toBlob(res, 'image/jpeg', 0.72)) })
  }, [])

  // ---------- detection loop ----------
  // re-render only when what is shown changes, not on every camera frame
  const shown = useRef('')
  const showOut = useCallback((o: Output) => {
    const k = `${o.status}|${o.hint ?? ''}|${o.bad?.join(',') ?? ''}|${o.holding ? 1 : 0}`
    if (k === shown.current) return
    shown.current = k
    setOut(o)
  }, [])
  useEffect(() => {
    let raf = 0
    let lastVideoTime = -1
    let lastSnap = 0
    let lastHoldProof = 0
    let errors = 0
    let stopped = false
    const loop = async () => {
      if (stopped) return
      const v = videoRef.current
      const c = canvasRef.current
      const a = analyzerRef.current
      if (v && c && a && !loading && v.readyState >= 2 && v.currentTime !== lastVideoTime) {
        lastVideoTime = v.currentTime
        const now = performance.now()
        if (c.width !== v.videoWidth) {
          c.width = v.videoWidth
          c.height = v.videoHeight
        }
        const ctx = c.getContext('2d')!
        ctx.clearRect(0, 0, c.width, c.height)
        const aspect = v.videoWidth / v.videoHeight
        let pose: Landmark[] | undefined
        let faceBox: { width: number } | undefined
        try {
          if (needsFace) {
            const fd = await getFace()
            if (stopped) return
            const det = fd.detectForVideo(v, nextTimestamp('face'))
            const d = det.detections[0]?.boundingBox
            if (d) {
              faceBox = { width: d.width / v.videoWidth }
              ctx.strokeStyle = accent
              ctx.lineWidth = 4
              ctx.beginPath()
              ctx.roundRect(d.originX, d.originY, d.width, d.height, 18)
              ctx.stroke()
            }
          } else {
            const pl = await getPose()
            if (stopped) return
            const res = pl.detectForVideo(v, nextTimestamp('pose'))
            pose = res.landmarks[0]
          }
          errors = 0
        } catch {
          // a dropped frame is fine; several in a row mean the model is stuck → restart it
          if (++errors >= 5) {
            errors = 0
            resetModel(needsFace ? 'face' : 'pose')
          }
        }
        const lum = needsFace ? luminance(v) : undefined
        const live = phaseRef.current === 'live'
        if (phaseRef.current === 'countdown') a.observe({ t: now, pose, face: faceBox, luminance: lum, aspect })
        const o = live ? a.step({ t: now, pose, face: faceBox, luminance: lum, aspect }) : { status: pose || faceBox ? 'ready' : 'searching', hint: undefined } as Output
        if (pose && cfg.current.showSkeleton !== false) drawSkeleton(ctx, pose, c.width, c.height, o.bad ?? [], accent)

        if (live) {
          if (now - lastSnap > 120) {
            lastSnap = now
            capture(now)
          }
          showOut(o)
          if (o.undo) {
            setCount(a.count)
            setRepScores((s) => s.slice(0, -1))
            repTimes.current.pop()
            proofRef.current.pop()
          }
          if (o.rep) {
            lastRepAt.current = now
            const n = a.count
            setCount(n)
            setRepScores((s) => [...s, o.rep!.score])
            repTimes.current.push(Math.round(now))
            keepProof(o.rep.bottomT ?? now)
            const sc = o.rep.score
            if (cfg.current.repFlash !== false) setFlash({ key: now, color: sc >= 90 ? '#30d158' : sc >= 65 ? '#ffd60a' : '#ff453a' })
            if (o.rep.issues.length && now - lastCue.current > 2500) {
              lastCue.current = now
              speak(`${cfg.current.voiceCount !== false ? `${n}. ` : ''}${ISSUES[o.rep.issues[0]]}`, cfg.current.voice)
            } else if (cfg.current.voiceCount !== false) speak(String(n), cfg.current.voice)
            if (n === target) {
              beep(990, 300, cfg.current.sounds)
              setTimeout(() => speak('Ziel erreicht', cfg.current.voice), 500)
            }
          }
          // set is over: target reached and a short pause, or a long pause after some reps
          if (!autoEnding.current && sets > 1) {
            const n = a.kind === 'hold' ? a.seconds : a.count
            const idle = now - (lastRepAt.current || liveSince.current)
            if ((a.kind === 'hold' && n >= target) || (a.kind === 'reps' && n >= target && idle > 2500) || (a.kind === 'reps' && n > 0 && idle > 12000)) {
              autoEnding.current = true
              finishRef.current()
            }
          }
          if (a.kind === 'hold') {
            const sec = a.seconds
            setSeconds(sec)
            if (o.holding && now - lastHoldProof > 4000) {
              lastHoldProof = now
              keepProof(now)
            }
            if (Math.floor(sec) === target && Math.floor(sec - 0.05) < target) {
              beep(990, 300, cfg.current.sounds)
              speak('Geschafft', cfg.current.voice)
            }
          }
        } else showOut(o)
      }
      raf = requestAnimationFrame(() => void loop())
    }
    raf = requestAnimationFrame(() => void loop())
    return () => {
      stopped = true
      cancelAnimationFrame(raf)
    }
  }, [loading, needsFace, accent, capture, keepProof, target, showOut])

  // ---------- countdown ----------
  const start = () => {
    unlockAudio()
    analyzerRef.current = createAnalyzer(ex, mode)
    snapsRef.current = []
    proofRef.current = []
    repTimes.current = []
    setCount(0)
    setSeconds(0)
    setRepScores([])
    lastRepAt.current = 0
    autoEnding.current = false
    setPhase('countdown')
    phaseRef.current = 'countdown'
    setCountdown(3)
    beep(660, 120, settings.sounds)
    let n = 3
    const t = setInterval(() => {
      n--
      if (n > 0) {
        setCountdown(n)
        beep(660, 120, settings.sounds)
      } else {
        clearInterval(t)
        beep(990, 250, settings.sounds)
        speak('Los', settings.voice)
        setPhase('live')
        phaseRef.current = 'live'
        liveSince.current = performance.now()
      }
    }, 1000)
  }

  const finish = async () => {
    const a = analyzerRef.current
    if (!a) return
    setSaving(true)
    const s = a.summary()
    if (s.ignored > 0 && a.kind === 'reps') toast(`${s.ignored} Bewegung${s.ignored === 1 ? '' : 'en'} beim Einrichten oder Stoppen nicht gezählt`)
    // keep at most 3 snapshots: first, middle and last rep
    const all = proofRef.current
    const pick = all.length <= 3 ? all : [all[0], all[Math.floor(all.length / 2)], all[all.length - 1]]
    const images = (await Promise.all(pick.map((p) => p.blob))).filter((b): b is Blob => !!b)
    const id = uid()
    await db.proofs.put({ id, sessionId, exerciseId: ex.id, createdAt: Date.now(), reps: s.reps, seconds: s.seconds, formScore: s.score, issues: s.issues, repTimes: repTimes.current, images })
    const result = { reps: s.reps, seconds: s.seconds, formScore: s.score, proofId: id }
    if (setIdx + 1 >= sets) {
      onDone(result)
      return
    }
    // more sets: rest right here, the camera keeps running
    onSet?.(result, setIdx)
    beep(990, 250, cfg.current.sounds)
    speak(`Satz ${setIdx + 1} geschafft. ${restSec} Sekunden Pause.`, cfg.current.voice)
    setSetIdx(setIdx + 1)
    setRestEnd(Date.now() + restSec * 1000)
    setRestLeft(restSec)
    setPhase('rest')
    phaseRef.current = 'rest'
    setSaving(false)
  }
  finishRef.current = () => void finish()

  // ---------- rest between sets ----------
  useEffect(() => {
    if (phase !== 'rest') return
    let warned = false
    const t = setInterval(() => {
      const left = Math.ceil((restEnd - Date.now()) / 1000)
      setRestLeft(Math.max(0, left))
      if (left === 5 && !warned) {
        warned = true
        speak('Gleich geht es weiter. In Position.', cfg.current.voice)
      }
      if (left <= 0) {
        clearInterval(t)
        start()
      }
    }, 250)
    return () => clearInterval(t)
    // start is stable enough for this purpose (it only reads refs and setters)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, restEnd])

  const value = hold ? Math.floor(seconds) : count
  const done = phase === 'live' && value > 0
  const mirror = facing === 'user'

  return (
    <Portal>
    <motion.div className={cx('fixed inset-0 z-[70] transition-colors duration-300', hidden ? 'cam-plain bg-[var(--bg)] text-[color:var(--ink)]' : 'bg-black text-white')} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      {/* the whole camera image (what the detection sees), blurred copy fills the edges */}
      <video ref={bgRef} playsInline muted autoPlay aria-hidden className={cx('absolute inset-0 h-full w-full scale-110 object-cover blur-2xl transition-opacity duration-500', mirror && '-scale-x-110', videoOn && !hidden ? 'opacity-50' : 'opacity-0')} />
      <video ref={videoRef} playsInline muted autoPlay onPlaying={() => setVideoOn(true)} className={cx('absolute inset-0 h-full w-full object-contain transition-opacity duration-500', mirror && '-scale-x-100', videoOn && !hidden ? 'opacity-100' : 'opacity-0')} />
      <canvas ref={canvasRef} className={cx('absolute inset-0 h-full w-full object-contain transition-opacity duration-300', mirror && '-scale-x-100', hidden && 'opacity-0')} />
      {hidden && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 flex-col items-center gap-2 text-[color:var(--ink-3)]">
          <EyeOff size={34} />
          <span className="text-[15px] font-medium">{phase === 'setup' ? 'Kamerabild aus, die Erkennung läuft' : 'Kamerabild aus, es zählt weiter'}</span>
          <span className={cx('mt-1 h-2.5 w-2.5 rounded-full', loading ? 'animate-pulse bg-[var(--ink-3)]' : out.status === 'searching' ? 'bg-[#ffd60a]' : 'bg-[#30d158]')} aria-hidden />
        </div>
      )}
      <AnimatePresence>
        {flash && (
          <motion.div
            key={flash.key}
            className="pointer-events-none absolute inset-0 z-10"
            style={{ boxShadow: `inset 0 0 0 8px ${flash.color}, inset 0 0 120px 24px ${flash.color}` }}
            initial={{ opacity: 0.95 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>
      {!hidden && <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-black/60 to-transparent" />}
      {!hidden && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/75 to-transparent" />}

      {/* top bar */}
      <div className="pt-safe absolute inset-x-0 top-0 flex items-center justify-between px-4">
        <button onClick={onClose} aria-label="Schliessen" className="press mt-2 grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur"><X size={22} /></button>
        <div className="mt-2 max-w-[45%] truncate text-center text-[15px] font-semibold drop-shadow">{ex.title}</div>
        <div className="mt-2 flex gap-2">
          <button onClick={toggleHidden} aria-label={hidden ? 'Kamerabild zeigen' : 'Kamerabild ausblenden'} aria-pressed={hidden} className={cx('press grid h-10 w-10 place-items-center rounded-full backdrop-blur', hidden ? 'bg-white text-black' : 'bg-black/40')}>{hidden ? <EyeOff size={20} /> : <Eye size={20} />}</button>
          <button onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')} aria-label="Kamera wechseln" className="press grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur"><RefreshCw size={20} /></button>
        </div>
      </div>

      {/* big counter */}
      {phase === 'live' && (
        <div className="pointer-events-none absolute inset-x-0 top-[calc(var(--safe-top)+64px)] flex flex-col items-center">
          <motion.div key={value} initial={{ transform: 'translate3d(0px, 0px, 0) scale(1.25) rotate(0deg)' }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)' }} transition={{ type: 'spring', damping: 14, stiffness: 400 }} className="num text-[112px] font-bold leading-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.5)]">
            {value}
          </motion.div>
          <div className="num -mt-1 text-[17px] font-semibold opacity-80">{hold ? `von ${target} Sek.` : `von ${target}`}{sets > 1 ? `, Satz ${setIdx + 1} von ${sets}` : ''}</div>
          {repScores.length > 0 && (
            <div className="mt-3 flex max-w-[80%] flex-wrap justify-center gap-1.5">
              {repScores.map((s, i) => (
                <span key={i} className="h-2.5 w-2.5 rounded-full" style={{ background: s >= 90 ? '#30d158' : s >= 65 ? '#ffd60a' : '#ff453a' }} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* rest between sets */}
      <AnimatePresence>
        {phase === 'rest' && (
          <motion.div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/70 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="text-[17px] font-semibold text-white/70">Pause</div>
            <div className="relative mt-3 grid h-[210px] w-[210px] place-items-center">
              <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
                <circle cx="50" cy="50" r="45" fill="none" stroke={hidden ? 'var(--line)' : 'rgba(255,255,255,0.15)'} strokeWidth="6" />
                <circle cx="50" cy="50" r="45" fill="none" stroke={accent} strokeWidth="6" strokeLinecap="round" strokeDasharray={2 * Math.PI * 45} strokeDashoffset={2 * Math.PI * 45 * (1 - restLeft / Math.max(1, restSec))} style={{ transition: 'stroke-dashoffset 250ms linear' }} />
              </svg>
              <span className="num text-[76px] font-bold leading-none">{restLeft}</span>
            </div>
            <div className="mt-4 text-[19px] font-semibold">Als Nächstes: Satz {setIdx + 1} von {sets}</div>
            <div className="mt-1 text-[15px] text-white/70">{hold ? `${target} Sekunden` : `${target} Wiederholungen`}. Bleib einfach in Position.</div>
            <div className="mt-8 flex gap-3">
              <button onClick={() => setRestEnd((e) => e - 15000)} className="press num h-12 rounded-full bg-white/15 px-5 text-[16px] font-semibold">−15</button>
              <button onClick={() => setRestEnd((e) => e + 15000)} className="press num h-12 rounded-full bg-white/15 px-5 text-[16px] font-semibold">+15</button>
              <button onClick={() => setRestEnd(Date.now())} className="press h-12 rounded-full bg-white px-6 text-[16px] font-semibold text-black">Los geht's</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* countdown */}
      <AnimatePresence>
        {phase === 'countdown' && (
          <motion.div key={countdown} initial={{ transform: 'translate3d(0px, 0px, 0) scale(1.6) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} exit={{ opacity: 0 }} className="num pointer-events-none absolute inset-0 grid place-items-center text-[160px] font-bold drop-shadow-lg">
            {countdown}
          </motion.div>
        )}
      </AnimatePresence>

      {/* bottom area */}
      <div className="pb-safe absolute inset-x-0 bottom-0 px-4">
        {error ? (
          <div className="mb-4 rounded-[18px] bg-black/60 p-4 text-[15px] backdrop-blur">{error}</div>
        ) : phase === 'setup' ? (
          <div className="mb-4 rounded-[22px] bg-black/55 p-4 backdrop-blur-xl">
            {isPushup && (
              <div className="mb-3 flex rounded-[10px] bg-white/15 p-0.5">
                {([['face', 'Handy unter der Brust'], ['side', 'Handy seitlich']] as const).map(([m, l]) => (
                  <button key={m} onClick={() => setMode(m)} className={cx('h-9 flex-1 rounded-[8px] text-[14px] font-semibold', mode === m ? 'bg-white text-black' : 'text-white')}>{l}</button>
                ))}
              </div>
            )}
            <p className="text-[15px] leading-snug text-white/90">{setupHint(ex, mode)}</p>
            <div className="mt-2 flex items-center gap-2 text-[13px] text-white/70">
              <span className={cx('h-2 w-2 rounded-full', loading ? 'animate-pulse bg-white/60' : out.status === 'searching' ? 'bg-[#ffd60a]' : 'bg-[#30d158]')} />
              {loading ? 'Bewegungserkennung lädt …' : out.status === 'searching' ? (needsFace ? 'Kein Gesicht erkannt' : 'Noch kein Körper erkannt') : needsFace ? 'Gesicht erkannt' : 'Körper erkannt'}
            </div>
            <button onClick={start} className="press mt-3 flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[var(--accent)] text-[17px] font-semibold disabled:opacity-40">
              <Camera size={20} /> Start
            </button>
          </div>
        ) : phase === 'live' ? (
          <div className="mb-4 space-y-3">
            <AnimatePresence mode="wait">
              {(out.hint || out.status !== 'ready') && (
                <motion.div key={out.hint ?? out.status} initial={{ transform: 'translate3d(0px, 8px, 0) scale(1) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} exit={{ opacity: 0 }} className={cx('mx-auto w-fit rounded-full px-4 py-2 text-[15px] font-semibold backdrop-blur', out.bad?.length ? 'bg-[#ff453a]/85' : 'bg-black/55')}>
                  {out.hint ?? (out.status === 'calibrating' ? 'Kurz ruhig halten …' : 'Suche dich im Bild …')}
                </motion.div>
              )}
            </AnimatePresence>
            <button onClick={finish} disabled={!done || saving} className="press flex h-[56px] w-full items-center justify-center gap-2 rounded-[16px] bg-white text-[17px] font-semibold text-black disabled:opacity-40">
              {done ? <><Check size={22} strokeWidth={3} /> {setIdx + 1 < sets ? 'Satz fertig' : 'Fertig'}, {hold ? `${value} Sek.` : `${value} Wdh.`}</> : 'Warte auf die erste Wiederholung'}
            </button>
            <p className="flex items-center justify-center gap-1.5 text-[12px] text-white/60"><ShieldCheck size={14} /> {sets > 1 ? 'Der Satz endet automatisch, danach startet die Pause' : 'Bilder bleiben auf deinem Gerät'}</p>
          </div>
        ) : null}
      </div>
    </motion.div>
    </Portal>
  )
}
