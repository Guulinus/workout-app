import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './app/App'
import { applySafeAreaFallback } from './app/hooks'
import './index.css'

// A new version is downloaded in the background and becomes active the next time
// the app is opened. No reload while you use it (that showed up as a short "reset").
registerSW({ immediate: true, onNeedRefresh() {} })
applySafeAreaFallback()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
