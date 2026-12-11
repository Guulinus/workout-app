import { Flashlight, Keyboard, X } from 'lucide-react'
import { useBlackStatusBar } from '@/app/hooks'
import { useEffect, useRef, useState } from 'react'
import { openCamera, releaseCamera } from '@/features/camera/stream'
import { beep, keepAwake } from '@/lib/device'
import { Portal, cx } from '@/ui'

const BASE = import.meta.env.BASE_URL

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }
let detector: Promise<Detector> | null = null

/** iOS Safari has no native BarcodeDetector → use the ZXing (WebAssembly) ponyfill. */
export function getDetector(): Promise<Detector> {
  detector ??= (async () => {
    const formats = ['ean_13', 'ean_8', 'upc_a', 'upc_e']
    const native = (globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector
    if (native) {
      try {
        return new native({ formats })
      } catch {
        /* fall through to ponyfill */
      }
    }
    const mod = await import('barcode-detector/ponyfill')
    mod.setZXingModuleOverrides({ locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? `${BASE}zxing/zxing_reader.wasm` : prefix + path) })
    return new mod.BarcodeDetector({ formats: formats as never }) as unknown as Detector
  })()
  detector.catch(() => (detector = null))
  return detector
}

export function BarcodeScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  useBlackStatusBar()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [manual, setManual] = useState(false)
  const [code, setCode] = useState('')
  const [torch, setTorch] = useState(false)
  // show the picture only once the camera really runs (avoids a small frame that jumps to full screen)
  const [playing, setPlaying] = useState(false)
  const [torchSupported, setTorchSupported] = useState(false)
  const trackRef = useRef<MediaStreamTrack | null>(null)

  useEffect(() => {
    let stream: MediaStream | null = null
    let stopped = false
    let timer = 0
    void keepAwake(true)
    const run = async () => {
      try {
        stream = await openCamera('environment', { width: 1280, height: 720 })
      } catch (e) {
        setError((e as Error).name === 'NotAllowedError' ? 'Kein Kamerazugriff. Erlaube ihn in den iPhone-Einstellungen oder gib den Barcode von Hand ein.' : 'Die Kamera konnte nicht gestartet werden.')
        setManual(true)
        return
      }
      if (stopped) return releaseCamera(stream)
      const track = stream.getVideoTracks()[0]
      trackRef.current = track
      setTorchSupported(!!(track.getCapabilities?.() as { torch?: boolean } | undefined)?.torch)
      const v = videoRef.current!
      v.srcObject = stream
      await v.play().catch(() => undefined)
      const det = await getDetector().catch(() => null)
      if (!det) {
        setError('Der Scanner konnte nicht geladen werden. Gib den Barcode von Hand ein.')
        setManual(true)
        return
      }
      let last = ''
      let hits = 0
      const tick = async () => {
        if (stopped) return
        if (v.readyState >= 2) {
          try {
            const found = await det.detect(v)
            const value = found[0]?.rawValue
            // require the same code twice in a row to avoid misreads
            if (value && value === last) hits++
            else hits = value ? 1 : 0
            last = value ?? ''
            if (hits >= 2) {
              beep(1200, 90)
              onCode(value!)
              return
            }
          } catch {
            /* next frame */
          }
        }
        timer = window.setTimeout(() => void tick(), 120)
      }
      void tick()
    }
    void run()
    return () => {
      stopped = true
      clearTimeout(timer)
      releaseCamera(stream)
      void keepAwake(false)
    }
  }, [onCode])

  const toggleTorch = async () => {
    const t = trackRef.current
    if (!t) return
    try {
      await t.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] })
      setTorch(!torch)
    } catch {
      setTorchSupported(false)
    }
  }

  return (
    <Portal>
    <div className="fixed inset-0 z-[70] bg-black text-white">
      <video ref={videoRef} playsInline muted autoPlay onPlaying={() => setPlaying(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} className={cx('absolute inset-0 transition-opacity duration-200', playing ? 'opacity-100' : 'opacity-0')} />
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <div className="relative h-40 w-[78%] max-w-sm rounded-[22px] shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
          <span className="absolute inset-x-6 top-1/2 h-0.5 -translate-y-1/2 animate-pulse rounded bg-[var(--accent)]" />
          {(['left-0 top-0 border-l-4 border-t-4 rounded-tl-[22px]', 'right-0 top-0 border-r-4 border-t-4 rounded-tr-[22px]', 'left-0 bottom-0 border-l-4 border-b-4 rounded-bl-[22px]', 'right-0 bottom-0 border-r-4 border-b-4 rounded-br-[22px]'] as const).map((c) => (
            <span key={c} className={cx('absolute h-8 w-8 border-white', c)} />
          ))}
        </div>
      </div>
      <div className="pt-safe absolute inset-x-0 top-0 flex items-center justify-between px-4">
        <button onClick={onClose} aria-label="Schliessen" className="press mt-2 grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur"><X size={22} /></button>
        <div className="mt-2 text-[15px] font-semibold">Barcode scannen</div>
        <button onClick={toggleTorch} disabled={!torchSupported} aria-label="Licht" className={cx('press mt-2 grid h-10 w-10 place-items-center rounded-full backdrop-blur disabled:opacity-30', torch ? 'bg-white text-black' : 'bg-black/40')}><Flashlight size={20} /></button>
      </div>
      <div className="pb-safe absolute inset-x-0 bottom-0 px-4">
        {error && <p className="mb-3 rounded-[16px] bg-black/60 p-3 text-[15px] backdrop-blur">{error}</p>}
        {manual ? (
          <form
            className="mb-4 flex gap-2 rounded-[18px] bg-black/60 p-2 backdrop-blur"
            onSubmit={(e) => {
              e.preventDefault()
              if (code.replace(/\D/g, '').length >= 6) onCode(code.replace(/\D/g, ''))
            }}
          >
            <input autoFocus inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Barcode-Nummer" className="h-12 min-w-0 flex-1 rounded-[12px] bg-white/15 px-3 text-[17px] outline-none placeholder:text-white/50" />
            <button type="submit" className="press h-12 rounded-[12px] bg-[var(--accent)] px-4 font-semibold">Suchen</button>
          </form>
        ) : (
          <div className="mb-4 flex flex-col items-center gap-3">
            <p className="text-center text-[15px] text-white/85">Halte den Barcode in den Rahmen.</p>
            <button onClick={() => setManual(true)} className="press flex h-11 items-center gap-2 rounded-full bg-black/50 px-4 text-[15px] font-semibold backdrop-blur"><Keyboard size={18} /> Nummer eintippen</button>
          </div>
        )}
      </div>
    </div>
    </Portal>
  )
}
