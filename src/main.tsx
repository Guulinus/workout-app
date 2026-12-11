import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './app/App'
import { isUpdated, markUpdated, setRegistration } from './app/update'
import { applySafeAreaFallback } from './app/hooks'
import { keepViewportInPlace } from './app/viewport'
import { installGlobalErrorToasts } from './ui/feedback'
import './index.css'

// Updates: the new service worker installs and takes over in the background.
// We never reload while you look at the app (that was the visible "reset");
// instead the page reloads invisibly the moment you leave it, so the next time
// you open the app the new version is there. Checks for updates on every return.
navigator.serviceWorker?.addEventListener('controllerchange', () => {
  markUpdated()
  if (document.visibilityState === 'hidden') location.reload()
})
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return
    setRegistration(reg)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void reg.update().catch(() => undefined)
    })
  },
})
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && isUpdated()) location.reload()
})
applySafeAreaFallback()
keepViewportInPlace()
installGlobalErrorToasts()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
