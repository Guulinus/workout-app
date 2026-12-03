import { useEffect, useRef, useState } from 'react'

/** The nearest parent that scrolls vertically (the screen's scroller). */
function scroller(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if (o === 'auto' || o === 'scroll') return p
  }
  return null
}

/**
 * Long lists: show the first rows at once, add more just before you scroll to the end.
 * Starts over when the list changes (a new search or filter).
 */
export function useProgressive<T>(items: T[], first = 40, step = 60) {
  const [n, setN] = useState(first)
  const [prev, setPrev] = useState(items)
  if (prev !== items) {
    setPrev(items)
    setN(first)
  }
  const more = n < items.length
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!more || !el) return
    // watch the scroller itself, so rows are added about two screens ahead
    const io = new IntersectionObserver((e) => {
      if (e.some((x) => x.isIntersecting)) setN((v) => v + step)
    }, { root: scroller(el), rootMargin: '0px 0px 1400px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [more, n, step])
  return { shown: more ? items.slice(0, n) : items, more: more ? <div ref={ref} aria-hidden className="h-px" /> : null }
}

/** For rows: the browser skips layout and painting while a row is far off screen. */
export const offscreen = (height: number): React.CSSProperties => ({ contentVisibility: 'auto', containIntrinsicSize: `auto ${height}px` })
