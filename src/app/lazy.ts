import { lazy, type ComponentType } from 'react'

// Rarely used screens live in their own files, so the app starts with less code to read.
// After start-up they are fetched in idle time; once fetched they render with no wait:
// the lazy loader then hands React an already-settled value instead of a promise.

const loaders: (() => Promise<unknown>)[] = []

export function lazyPart<M extends Record<string, unknown>, K extends keyof M>(load: () => Promise<M>, name: K): M[K] {
  let mod: M | undefined
  let pending: Promise<M> | undefined
  const get = () => (pending ??= load().then((m) => (mod = m)).catch((e) => {
    pending = undefined
    throw e
  }))
  loaders.push(get)
  type Mod = { default: ComponentType<unknown> }
  return lazy<ComponentType<unknown>>(() => {
    if (mod) {
      const ready = { default: mod[name] as ComponentType<unknown> }
      // a settled thenable: React reads it right away and never shows the fallback
      return { then: (ok: (v: Mod) => void) => ok(ready) } as unknown as Promise<Mod>
    }
    return get().then((m) => ({ default: m[name] as ComponentType<unknown> }))
  }) as unknown as M[K]
}

let started = false
/** Fetch every lazy part when the phone is idle, one after another. */
export function prefetchLazyParts() {
  if (started) return
  started = true
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
  const idle = (fn: () => void) => (w.requestIdleCallback ? w.requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 800))
  let i = 0
  const next = () => {
    const l = loaders[i++]
    if (!l) return
    l().catch(() => undefined).finally(() => idle(next))
  }
  setTimeout(() => idle(next), 1200)
}
