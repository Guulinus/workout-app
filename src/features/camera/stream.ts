// One shared camera for the whole app.
//
// iOS (Safari and Home Screen apps) forgets a camera permission about one minute
// after the last camera stream was stopped, and then asks again. Between two sets
// with the camera counter that is almost always the case. So when a screen is done
// with the camera we do not stop it right away: the stream is parked (its picture
// switched off, nothing is filmed or shown) and handed to the next screen that
// needs it. Only after a longer pause is it really stopped.

export type Facing = 'user' | 'environment'

/** How long a parked camera is kept: long enough for a rest between sets. */
const PARK_MS = 5 * 60_000

let current: { stream: MediaStream; facing: Facing; parked: boolean; users: number } | null = null
let parkTimer: ReturnType<typeof setTimeout> | undefined
// requests run one after another, so two screens (or React's double start in dev)
// never open two cameras at once
let queue: Promise<unknown> = Promise.resolve()

const live = (s: MediaStream) => s.getVideoTracks().some((t) => t.readyState === 'live')

function stopCurrent() {
  clearTimeout(parkTimer)
  current?.stream.getTracks().forEach((t) => t.stop())
  current = null
}

/**
 * Get the camera. Reuses the parked stream when it films the same side;
 * otherwise opens a new one (while the old one still runs, so iOS sees the
 * camera in use and does not ask again).
 */
export function openCamera(facing: Facing, size: { width: number; height: number }): Promise<MediaStream> {
  const next = queue.then(() => open(facing, size))
  queue = next.catch(() => undefined)
  return next
}

async function open(facing: Facing, size: { width: number; height: number }): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera'), { name: 'NotSupportedError' })
  clearTimeout(parkTimer)
  if (current && current.facing === facing && live(current.stream)) {
    const s = current.stream
    current.parked = false
    current.users++
    s.getTracks().forEach((t) => (t.enabled = true))
    // best effort: ask for this screen's picture size, keep going if the phone says no
    await s.getVideoTracks()[0]?.applyConstraints({ facingMode: facing, width: { ideal: size.width }, height: { ideal: size.height } }).catch(() => undefined)
    return s
  }
  const old = current
  current = null
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: size.width }, height: { ideal: size.height } }, audio: false })
    current = { stream: s, facing, parked: false, users: 1 }
    return s
  } finally {
    old?.stream.getTracks().forEach((t) => t.stop())
  }
}

/** The screen is done with the camera: park it (picture off) and stop it later. */
export function releaseCamera(stream: MediaStream | null | undefined) {
  if (!stream) return
  if (current?.stream !== stream) {
    stream.getTracks().forEach((t) => t.stop())
    return
  }
  if (--current.users > 0) return // another screen still films with it
  const track = stream.getVideoTracks()[0]
  void track?.applyConstraints({ advanced: [{ torch: false } as MediaTrackConstraintSet] }).catch(() => undefined)
  stream.getTracks().forEach((t) => (t.enabled = false))
  current.parked = true
  clearTimeout(parkTimer)
  parkTimer = setTimeout(stopCurrent, PARK_MS)
}

/** Stop the camera now (e.g. when the app is closed for good). */
export function stopCamera() {
  stopCurrent()
}

// Leaving the app: a parked camera is not kept running in the background.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && current?.parked) stopCurrent()
  })
}
