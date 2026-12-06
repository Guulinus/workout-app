import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react'
import { Component, type ReactNode } from 'react'
import { create } from 'zustand'
import { haptic } from '@/lib/haptics'

// ---------------------------------------------------------------------------
// Toasts: short confirmations and error messages
// ---------------------------------------------------------------------------
interface ToastAction {
  label: string
  run: () => void | Promise<unknown>
}
interface Toast {
  id: number
  text: string
  kind: 'ok' | 'error'
  action?: ToastAction
}
interface ToastState {
  toasts: Toast[]
  show: (text: string, kind?: Toast['kind'], action?: ToastAction) => void
  dismiss: (id: number) => void
}
let seq = 1
export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  show: (text, kind = 'ok', action) => {
    const id = seq++
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, kind, action }] }))
    // messages with a button stay longer so there is time to tap it
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), action ? 5500 : kind === 'error' ? 4000 : 2200)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))
export const toast = (text: string, kind?: Toast['kind'], action?: ToastAction) => useToasts.getState().show(text, kind, action)

/** Confirmation with a "Rückgängig" button for anything that was deleted or removed. */
export const undoable = (text: string, undo: () => void | Promise<unknown>) => toast(text, 'ok', { label: 'Rückgängig', run: undo })

export function Toasts() {
  const toasts = useToasts((s) => s.toasts)
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+8px)] z-[95] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ transform: 'translate3d(0px, -24px, 0) scale(0.96) rotate(0deg)', opacity: 0 }}
            animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }}
            exit={{ transform: 'translate3d(0px, -16px, 0) scale(0.96) rotate(0deg)', opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 380 }}
            className={`glass flex max-w-sm items-center gap-2.5 rounded-full py-2.5 text-[15px] font-semibold ${t.action ? 'pointer-events-auto pl-4 pr-2' : 'px-4'}`}
          >
            {t.kind === 'ok' ? <CheckCircle2 size={18} className="shrink-0 text-[color:var(--color-sage)]" /> : <AlertTriangle size={18} className="shrink-0 text-[color:var(--color-danger)]" />}
            <span>{t.text}</span>
            {t.action && (
              <button
                onClick={() => {
                  haptic('medium')
                  useToasts.getState().dismiss(t.id)
                  void t.action!.run()
                }}
                className="flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 text-[14px] font-semibold text-white"
              >
                <RotateCcw size={14} /> {t.action.label}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

/** Unexpected async errors (e.g. a failed database write) become a visible message. */
export function installGlobalErrorToasts() {
  window.addEventListener('unhandledrejection', (e) => {
    const msg = String((e.reason as Error)?.message ?? e.reason ?? '')
    // network hiccups of optional features are handled where they happen
    if (/abort|NetworkError|Failed to fetch|Load failed/i.test(msg)) return
    console.error(e.reason)
    toast('Das hat nicht geklappt. Bitte nochmal versuchen.', 'error')
  })
}

// ---------------------------------------------------------------------------
// Error boundary: a crashing screen shows a card instead of a white page
// ---------------------------------------------------------------------------
export class ErrorBoundary extends Component<{ children: ReactNode; label?: string }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error) {
    console.error('Screen error', error)
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--bg)] px-8 text-center">
        <div className="grid h-16 w-16 place-items-center rounded-[20px] bg-[color-mix(in_srgb,var(--color-danger)_14%,transparent)] text-[color:var(--color-danger)]">
          <AlertTriangle size={30} />
        </div>
        <div className="mt-4 text-[20px] font-semibold">Hier ist etwas schiefgelaufen</div>
        <p className="mt-1.5 max-w-xs text-[15px] text-[color:var(--ink-2)]">Deine Daten sind sicher. Versuch es nochmal oder lade die App neu.</p>
        <div className="mt-5 flex gap-2">
          <button onClick={() => { haptic(); this.setState({ error: null }) }} className="press flex h-11 items-center gap-2 rounded-[12px] bg-[var(--accent)] px-4 font-semibold text-white"><RotateCcw size={18} /> Nochmal</button>
          <button onClick={() => location.reload()} className="press h-11 rounded-[12px] bg-[var(--fill)] px-4 font-semibold">Neu laden</button>
        </div>
      </div>
    )
  }
}
