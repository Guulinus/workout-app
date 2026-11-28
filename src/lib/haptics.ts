// Haptic feedback for a web app.
// Android: Vibration API. iPhone (iOS 18+): Safari has no Vibration API, but toggling an
// <input type="checkbox" switch> plays the system "switch" haptic. We toggle a hidden one.
// iOS only allows this during a tap, so it works for button presses, not for timers.

let enabled = true
let label: HTMLLabelElement | null = null

export function setHapticsEnabled(on: boolean) {
  enabled = on
}

function iosSwitch() {
  if (!label) {
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.id = 'forge-haptic'
    input.setAttribute('aria-hidden', 'true')
    input.tabIndex = -1
    input.style.cssText = 'position:fixed;opacity:0;pointer-events:none;width:1px;height:1px;left:-10px;top:-10px'
    label = document.createElement('label')
    label.htmlFor = 'forge-haptic'
    label.setAttribute('aria-hidden', 'true')
    label.style.cssText = 'position:fixed;opacity:0;pointer-events:none;width:1px;height:1px;left:-10px;top:-10px'
    document.body.append(input, label)
  }
  label.click()
}

/** light = selection tick, medium = confirm, heavy = success / achievement */
export function haptic(kind: 'light' | 'medium' | 'heavy' = 'light') {
  if (!enabled || typeof document === 'undefined') return
  try {
    if ('vibrate' in navigator && typeof navigator.vibrate === 'function' && !/iPhone|iPad/.test(navigator.userAgent)) {
      navigator.vibrate(kind === 'light' ? 8 : kind === 'medium' ? 15 : [12, 40, 18])
      return
    }
    iosSwitch()
    // a "heavy" feedback = two quick ticks
    if (kind === 'heavy') setTimeout(iosSwitch, 90)
  } catch {
    /* not supported */
  }
}
