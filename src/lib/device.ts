// Small wrappers around browser features that work in iOS home-screen apps.

let voice: SpeechSynthesisVoice | null | undefined
function germanVoice(): SpeechSynthesisVoice | null {
  if (voice !== undefined) return voice
  const voices = speechSynthesis.getVoices()
  voice = voices.find((v) => v.lang.startsWith('de') && /Anna|Helena|Markus|Siri/i.test(v.name)) ?? voices.find((v) => v.lang.startsWith('de')) ?? null
  return voice
}

export function speak(text: string, enabled = true) {
  if (!enabled || typeof speechSynthesis === 'undefined') return
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'de-DE'
  const v = germanVoice()
  if (v) u.voice = v
  u.rate = 1.05
  speechSynthesis.cancel()
  speechSynthesis.speak(u)
}

let ctx: AudioContext | null = null
/** Short beep. iOS needs a user gesture once before audio works; call unlockAudio() on a tap. */
export function beep(freq = 880, ms = 140, enabled = true) {
  if (!enabled) return
  try {
    ctx ??= new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = freq
    o.type = 'sine'
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + ms / 1000 + 0.02)
  } catch {
    /* audio not available */
  }
}

export function unlockAudio() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.getVoices()
  } catch {
    /* ignore */
  }
}

let lock: WakeLockSentinel | null = null
export async function keepAwake(on: boolean) {
  try {
    if (on && 'wakeLock' in navigator && !lock) {
      lock = await navigator.wakeLock.request('screen')
      lock.addEventListener('release', () => (lock = null))
    } else if (!on && lock) {
      await lock.release()
      lock = null
    }
  } catch {
    /* not supported or denied */
  }
}

export function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}
