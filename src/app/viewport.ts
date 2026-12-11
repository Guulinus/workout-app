/**
 * iOS Home Screen apps: after locking and unlocking the phone (or after the keyboard
 * closes) iOS sometimes leaves the whole document scrolled by a few points. You do not
 * see it, but every tap lands that far off ("Zurück" hits the item below it).
 * The app never scrolls the document itself (each screen scrolls its own area),
 * so whenever it moved, put it back to 0 and let the layout measure itself again.
 */
export function keepViewportInPlace() {
  const reset = () => {
    const vv = window.visualViewport
    const moved = window.scrollX || window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || (vv && (vv.offsetTop > 0.5 || vv.pageTop > 0.5))
    if (!moved) return
    // an open keyboard legitimately moves the view: leave it alone while typing
    const a = document.activeElement
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || (a as HTMLElement).isContentEditable)) return
    window.scrollTo(0, 0)
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
  }
  // iOS settles the window size in steps after unlocking: check a few times
  const soon = () => {
    reset()
    for (const ms of [60, 250, 700, 1500]) setTimeout(reset, ms)
  }
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && soon())
  window.addEventListener('pageshow', soon)
  window.addEventListener('focus', soon)
  window.addEventListener('orientationchange', soon)
  window.addEventListener('resize', reset)
  window.addEventListener('scroll', reset, { passive: true })
  window.visualViewport?.addEventListener('resize', reset)
  window.visualViewport?.addEventListener('scroll', reset)
  // keyboard closed: iOS often forgets to scroll back
  document.addEventListener('focusout', () => setTimeout(reset, 120))
}
