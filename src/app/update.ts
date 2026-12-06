// App updates. The service worker installs a new version in the background; normally the page
// switches over invisibly when you leave the app. "Nach Updates suchen" does it right away.

let reg: ServiceWorkerRegistration | undefined
let updated = false

export function setRegistration(r: ServiceWorkerRegistration) {
  reg = r
}

/** A new version already took over in the background and only waits for a reload. */
export function markUpdated() {
  updated = true
}
export const isUpdated = () => updated

export type UpdateResult = 'latest' | 'updating' | 'offline' | 'unsupported'

function waitForActive(sw: ServiceWorker): Promise<void> {
  return new Promise((resolve) => {
    if (sw.state === 'activated') return resolve()
    const on = () => {
      if (sw.state === 'activated' || sw.state === 'redundant') {
        sw.removeEventListener('statechange', on)
        resolve()
      }
    }
    sw.addEventListener('statechange', on)
    // never hang: after 15 s the reload happens anyway
    setTimeout(resolve, 15000)
  })
}

/** Looks for a new version and, if there is one, installs it and reloads straight away. */
export async function checkForUpdate(): Promise<UpdateResult> {
  if (!('serviceWorker' in navigator) || !reg) return 'unsupported'
  if (updated) {
    location.reload()
    return 'updating'
  }
  if (!navigator.onLine) return 'offline'
  try {
    await reg.update()
  } catch {
    return 'offline'
  }
  const next = reg.installing ?? reg.waiting
  if (!next) return updated ? (location.reload(), 'updating') : 'latest'
  // skipWaiting is on, so the new worker activates by itself; a waiting one gets a nudge
  next.postMessage({ type: 'SKIP_WAITING' })
  void waitForActive(next).then(() => location.reload())
  return 'updating'
}
