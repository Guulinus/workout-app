import { ChevronLeft, ChevronRight, Minus, Plus, type LucideIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNav } from '@/app/nav'
import { haptic } from '@/lib/haptics'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
export { cx }

// ---------------------------------------------------------------------------
// Screen with iOS large title that collapses into the nav bar while scrolling
// ---------------------------------------------------------------------------
export function Screen({
  title,
  back,
  right,
  children,
  large = true,
  bottomInset = true,
}: {
  title: string
  back?: boolean | string
  right?: ReactNode
  children: ReactNode
  large?: boolean
  bottomInset?: boolean
}) {
  const pop = useNav((s) => s.pop)
  const ref = useRef<HTMLDivElement>(null)
  const [scrolled, setScrolled] = useState(!large)
  useEffect(() => {
    const el = ref.current
    if (!el || !large) return
    const on = () => setScrolled(el.scrollTop > 34)
    el.addEventListener('scroll', on, { passive: true })
    return () => el.removeEventListener('scroll', on)
  }, [large])

  return (
    <div className="absolute inset-0 flex flex-col">
      <header
        className={cx(
          'pt-safe absolute inset-x-0 top-0 z-20 transition-[background,border-color] duration-200',
          scrolled ? 'border-b border-[color:var(--line)] bg-[var(--nav-bar)] backdrop-blur-xl backdrop-saturate-150' : 'border-b border-transparent',
        )}
      >
        <div className="relative flex h-11 items-center px-2">
          <div className="z-10 flex min-w-0 flex-1 items-center">
            {back && (
              <button onClick={pop} className="press flex items-center gap-0.5 py-2 pr-2 text-[color:var(--accent)]" aria-label="Zurück">
                <ChevronLeft size={26} strokeWidth={2.2} />
                <span className="max-w-[9rem] truncate text-[17px]">{typeof back === 'string' ? back : 'Zurück'}</span>
              </button>
            )}
          </div>
          <div
            className={cx(
              'pointer-events-none absolute inset-x-24 truncate text-center text-[17px] font-semibold transition-opacity duration-200',
              scrolled ? 'opacity-100' : 'opacity-0',
            )}
          >
            {title}
          </div>
          <div className="z-10 flex flex-1 items-center justify-end gap-1 pr-2">{right}</div>
        </div>
      </header>
      <div ref={ref} className="scroll-area flex-1">
        <div className="pt-safe">
          <div className="h-11" />
          {large && <h1 className="title-round px-5 pb-2 pt-1 text-[34px] font-bold leading-tight">{title}</h1>}
          <div className={cx('pb-6', bottomInset && 'pb-[calc(120px+var(--safe-bottom))]')}>{children}</div>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Inset grouped list
// ---------------------------------------------------------------------------
export function Section({ title, footer, children, className }: { title?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('mx-4 mt-6', className)}>
      {title && <h2 className="mb-1.5 px-4 text-[13px] font-medium text-[color:var(--ink-2)]">{title}</h2>}
      <div className="overflow-hidden rounded-[14px] bg-[var(--surface)] shadow-[var(--shadow-soft)]">{children}</div>
      {footer && <p className="mt-1.5 px-4 text-[13px] leading-snug text-[color:var(--ink-3)]">{footer}</p>}
    </section>
  )
}

export function IconTile({ icon: Icon, color, size = 30 }: { icon: LucideIcon; color: string; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-[8px] text-white" style={{ background: color, width: size, height: size }}>
      <Icon size={size * 0.6} strokeWidth={2.2} />
    </span>
  )
}

export function Row({
  icon,
  iconColor = 'var(--accent)',
  leading,
  title,
  subtitle,
  value,
  onClick,
  chevron,
  right,
  destructive,
}: {
  icon?: LucideIcon
  iconColor?: string
  leading?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  value?: ReactNode
  onClick?: () => void
  chevron?: boolean
  right?: ReactNode
  destructive?: boolean
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick ? () => { haptic(); onClick() } : undefined}
      className={cx(
        'group relative flex w-full items-center gap-3 pl-4 text-left',
        onClick && 'active:bg-[var(--fill)]',
      )}
    >
      {icon && <IconTile icon={icon} color={iconColor} />}
      {leading}
      <div className="flex min-h-[46px] min-w-0 flex-1 items-center gap-2 border-b border-[color:var(--line)] py-2.5 pr-4 group-last:border-b-0">
        <div className="min-w-0 flex-1">
          <div className={cx('truncate text-[17px]', destructive && 'text-[color:var(--color-danger)]')}>{title}</div>
          {subtitle && <div className="truncate text-[14px] text-[color:var(--ink-2)]">{subtitle}</div>}
        </div>
        {value !== undefined && <div className="shrink-0 text-[17px] text-[color:var(--ink-2)]">{value}</div>}
        {right}
        {chevron && <ChevronRight size={18} className="shrink-0 text-[color:var(--ink-3)]" />}
      </div>
    </Tag>
  )
}

// ---------------------------------------------------------------------------
// Buttons & controls
// ---------------------------------------------------------------------------
export function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'lg',
  className,
  disabled,
  icon: Icon,
  type = 'button',
  'aria-label': ariaLabel,
}: {
  'aria-label'?: string
  children: ReactNode
  /** may return a promise: the button is locked until it settles (no double taps) */
  onClick?: () => void | Promise<unknown>
  variant?: 'primary' | 'tinted' | 'plain' | 'danger'
  size?: 'lg' | 'md' | 'sm'
  className?: string
  disabled?: boolean
  icon?: LucideIcon
  type?: 'button' | 'submit'
}) {
  const [busy, setBusy] = useState(false)
  const v = {
    primary: 'bg-[linear-gradient(180deg,color-mix(in_srgb,var(--accent)_82%,white),var(--accent)_55%)] text-white shadow-[0_10px_28px_-12px_var(--accent),inset_0_1px_0_rgba(255,255,255,0.25)]',
    tinted: 'bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-[color:var(--accent)]',
    plain: 'text-[color:var(--accent)]',
    danger: 'bg-[color-mix(in_srgb,var(--color-danger)_14%,transparent)] text-[color:var(--color-danger)]',
  }[variant]
  const s = { lg: 'h-[52px] px-6 text-[17px] rounded-[14px]', md: 'h-11 px-4 text-[16px] rounded-[12px]', sm: 'h-8 px-3 text-[15px] rounded-full' }[size]
  return (
    <button type={type} aria-label={ariaLabel} aria-busy={busy || undefined} onClick={async () => { if (!onClick || busy) return; haptic(variant === 'primary' ? 'medium' : 'light'); const r = onClick(); if (r instanceof Promise) { setBusy(true); try { await r } finally { setBusy(false) } } }} disabled={disabled || busy} className={cx('press inline-flex items-center justify-center gap-2 font-semibold disabled:opacity-40', v, s, className)}>
      {Icon && <Icon size={size === 'sm' ? 16 : 20} strokeWidth={2.4} />}
      {children}
    </button>
  )
}

export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void }) {
  return (
    <button
      onClick={() => { haptic(); onClick?.() }}
      className={cx(
        'press h-9 shrink-0 rounded-full px-3.5 text-[15px] font-medium transition-colors',
        active ? 'bg-[var(--ink)] text-[color:var(--bg)]' : 'bg-[var(--surface)] text-[color:var(--ink)] shadow-[var(--shadow-soft)]',
      )}
    >
      {children}
    </button>
  )
}

export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-[9px] bg-[var(--fill)] p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          onClick={() => { if (o.value !== value) haptic(); onChange(o.value) }}
          className={cx(
            'relative h-8 flex-1 rounded-[7px] text-[14px] font-medium transition-colors',
            value === o.value ? 'bg-[var(--surface-base)] shadow-sm dark:bg-[color-mix(in_srgb,var(--ink)_26%,var(--surface-base))]' : 'text-[color:var(--ink)]',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => { haptic(); onChange(!checked) }}
      className={cx('relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors', checked ? 'bg-[var(--color-sage)]' : 'bg-[var(--fill)]')}
    >
      <span className={cx('absolute left-0 top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-[2px]')} />
    </button>
  )
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 999, format }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; format?: (v: number) => string }) {
  const set = (v: number) => {
    haptic()
    onChange(Math.max(min, Math.min(max, Math.round(v * 100) / 100)))
  }
  return (
    <div className="flex items-center gap-1">
      <button aria-label="Weniger" onClick={() => set(value - step)} className="press grid h-8 w-10 place-items-center rounded-l-[9px] rounded-r-[3px] bg-[var(--fill)]">
        <Minus size={16} strokeWidth={2.6} />
      </button>
      <span className="num min-w-[3.2rem] text-center text-[17px] font-semibold">{format ? format(value) : value}</span>
      <button aria-label="Mehr" onClick={() => set(value + step)} className="press grid h-8 w-10 place-items-center rounded-l-[3px] rounded-r-[9px] bg-[var(--fill)]">
        <Plus size={16} strokeWidth={2.6} />
      </button>
    </div>
  )
}

export function TextField({ value, onChange, placeholder, type = 'text', inputMode, suffix, label }: { value: string | number; onChange: (v: string) => void; placeholder?: string; type?: string; inputMode?: 'numeric' | 'decimal' | 'text' | 'search'; suffix?: string; label?: string }) {
  return (
    <label className="flex min-h-[46px] items-center gap-3 border-b border-[color:var(--line)] px-4 last:border-b-0">
      {label && <span className="w-28 shrink-0 text-[17px]">{label}</span>}
      <input
        value={value}
        type={type}
        inputMode={inputMode}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 flex-1 bg-transparent py-3 text-[17px] outline-none placeholder:text-[color:var(--ink-3)]"
      />
      {suffix && <span className="text-[color:var(--ink-2)]">{suffix}</span>}
    </label>
  )
}

// ---------------------------------------------------------------------------
// Bottom sheet
// ---------------------------------------------------------------------------
/**
 * Renders on top of everything (directly in <body>). Screens are transformed and
 * have their own stacking order, so overlays inside them could end up under the tab bar.
 */
export function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body)
}

const SHEET_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** GPU animation of one property from its current value (so a drag or a half-done slide continues smoothly). */
function glide(el: HTMLElement, prop: 'transform' | 'opacity', to: string, ms: number, done?: () => void) {
  const from = getComputedStyle(el)[prop]
  for (const an of el.getAnimations()) an.cancel()
  el.style[prop] = to
  if (reduceMotion || from === to) {
    done?.()
    return
  }
  const anim = el.animate([{ [prop]: from }, { [prop]: to }], { duration: ms, easing: SHEET_EASE })
  if (done) anim.onfinish = done
}

/**
 * Bottom sheet. Slides run on the GPU (Web Animations); the grabber follows the finger.
 * Pull down far or fast enough to close.
 */
export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  // stays mounted while sliding out, with the content it had when it was open
  const [shown, setShown] = useState(open)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setShown(true)
  }
  const kids = useRef<ReactNode>(children)
  if (open) kids.current = children
  const panel = useRef<HTMLDivElement>(null)
  const backdrop = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useLayoutEffect(() => {
    const p = panel.current
    const b = backdrop.current
    if (!p || !b) return
    if (open) {
      if (!p.style.transform) {
        // fresh mount: start below the screen
        p.style.transform = 'translate3d(0,100%,0)'
        b.style.opacity = '0'
      }
      glide(p, 'transform', 'translate3d(0,0,0)', 440)
      glide(b, 'opacity', '1', 300)
    } else if (shown) {
      let gone = false
      const finish = () => {
        if (!gone) setShown(false)
        gone = true
      }
      glide(p, 'transform', `translate3d(0,${p.offsetHeight + 20}px,0)`, 300, finish)
      glide(b, 'opacity', '0', 300)
      const t = setTimeout(finish, 450)
      return () => clearTimeout(t)
    }
  }, [open, shown])

  const onGrab = (ev: React.PointerEvent<HTMLDivElement>) => {
    const p = panel.current
    const b = backdrop.current
    if (!p || !b || !open) return
    for (const an of [...p.getAnimations(), ...b.getAnimations()]) an.finish()
    const h = p.offsetHeight
    const y0 = ev.clientY
    let dy = 0
    let v = 0
    let ly = y0
    let lt = performance.now()
    const grip = ev.currentTarget
    try {
      grip.setPointerCapture(ev.pointerId)
    } catch {
      /* pointer already gone */
    }
    const move = (m: PointerEvent) => {
      const raw = m.clientY - y0
      // a little resistance upwards, free downwards
      dy = raw < 0 ? raw / 4 : raw
      const now = performance.now()
      v = 0.7 * v + 0.3 * ((m.clientY - ly) / Math.max(1, now - lt))
      ly = m.clientY
      lt = now
      p.style.transform = `translate3d(0,${dy}px,0)`
      b.style.opacity = String(Math.max(0, 1 - Math.max(0, dy) / h))
    }
    const up = () => {
      grip.removeEventListener('pointermove', move)
      grip.removeEventListener('pointerup', up)
      grip.removeEventListener('pointercancel', up)
      if (dy > Math.min(140, h * 0.35) || (v > 0.5 && dy > 16)) closeRef.current()
      else {
        glide(p, 'transform', 'translate3d(0,0,0)', 300)
        glide(b, 'opacity', '1', 300)
      }
    }
    grip.addEventListener('pointermove', move)
    grip.addEventListener('pointerup', up)
    grip.addEventListener('pointercancel', up)
  }

  if (!shown) return null
  return (
    <Portal>
      <div className={cx('fixed inset-0 z-50', !open && 'pointer-events-none')}>
        <div ref={backdrop} className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div ref={panel} role="dialog" aria-label={title} className="pb-safe absolute inset-x-0 bottom-0 flex max-h-[92vh] flex-col rounded-t-[22px] bg-[var(--bg)] shadow-[0_-8px_30px_rgba(0,0,0,0.18)]">
          <div className="flex shrink-0 cursor-grab touch-none flex-col items-center pt-2" onPointerDown={onGrab}>
            <span className="h-[5px] w-9 rounded-full bg-[var(--ink-3)] opacity-50" />
            {title ? <div className="pb-1 pt-3 text-[17px] font-semibold">{title}</div> : <div className="h-3" />}
          </div>
          <div className="scroll-area flex-1 pb-4">{kids.current}</div>
        </div>
      </div>
    </Portal>
  )
}

// ---------------------------------------------------------------------------
// Progress rings
// ---------------------------------------------------------------------------
export function Rings({ rings, size = 132, stroke = 14 }: { rings: { value: number; color: string; label?: string }[]; size?: number; stroke?: number }) {
  const gap = 3
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={rings.map((r) => `${r.label}: ${Math.round(r.value * 100)}%`).join(', ')}>
      {rings.map((r, i) => {
        const inset = i * (stroke + gap)
        return (
          <div key={i} className="absolute" style={{ left: inset, top: inset }}>
            <Ring value={r.value} color={r.color} size={size - 2 * inset} stroke={stroke} delay={100 + i * 120} />
          </div>
        )
      })}
    </div>
  )
}

const ringEase = (t: number) => 1 - Math.pow(1 - t, 3)
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A progress ring that fills up smoothly even in iOS Low Power Mode.
 * SVG stroke animations are drawn by JavaScript frame by frame (throttled to 30 fps there);
 * this ring is two half circles that only rotate, which the graphics chip animates by itself.
 */
export function Ring({ value, color, size, stroke, track, delay = 0, duration = 1100 }: { value: number; color: string; size: number; stroke: number; track?: string; delay?: number; duration?: number }) {
  const v = Math.max(0, Math.min(1, value))
  const right = useRef<HTMLDivElement>(null)
  const left = useRef<HTMLDivElement>(null)
  const cap = useRef<HTMLDivElement>(null)
  const shown = useRef(0)
  // 46° / 224° instead of 45° / 225°: the hidden half never peeks out as a hairline at the bottom
  const parts = (deg: number) => [46 + Math.min(deg, 180), 224 + Math.max(0, deg - 180), deg] as const
  useLayoutEffect(() => {
    const from = shown.current
    const to = v * 360
    shown.current = to
    const els = [right.current, left.current, cap.current]
    if (els.some((e) => !e)) return
    const end = parts(to)
    els.forEach((e, k) => (e!.style.transform = `rotate(${end[k]}deg)`))
    if (reducedMotion() || Math.abs(to - from) < 0.5) return
    // sampled curve: both halves and the end cap move as one eased sweep
    const N = 24
    const frames = Array.from({ length: N + 1 }, (_, j) => parts(from + (to - from) * ringEase(j / N)))
    const anims = els.map((e, k) => e!.animate(frames.map((f, j) => ({ transform: `rotate(${f[k]}deg)`, offset: j / N })), { duration, delay, easing: 'linear', fill: 'backwards' }))
    return () => anims.forEach((a) => a.cancel())
  }, [v, delay, duration])
  const half = (rot: 'r' | 'l') => (
    <div className="absolute top-0 h-full w-1/2 overflow-hidden" style={rot === 'r' ? { left: '50%' } : { left: 0 }}>
      <div
        ref={rot === 'r' ? right : left}
        className="absolute top-0 rounded-full"
        style={{ width: size, height: size, left: rot === 'r' ? -size / 2 : 0, border: `${stroke}px solid transparent`, borderBottomColor: color, borderLeftColor: color, transform: `rotate(${rot === 'r' ? 46 : 224}deg)` }}
      />
    </div>
  )
  return (
    <div className="relative" style={{ width: size, height: size }} aria-hidden>
      <div className="absolute inset-0 rounded-full" style={{ border: `${stroke}px solid ${track ?? color}`, opacity: track ? 1 : 0.18 }} />
      {v > 0 && (
        <>
          {half('r')}
          {half('l')}
          {/* round ends: one fixed at the top, one riding along with the tip */}
          <span className="absolute top-0 rounded-full" style={{ width: stroke, height: stroke, left: (size - stroke) / 2, background: color }} />
          <div ref={cap} className="absolute inset-0" style={{ transform: 'rotate(0deg)' }}>
            <span className="absolute top-0 rounded-full" style={{ width: stroke, height: stroke, left: (size - stroke) / 2, background: color }} />
          </div>
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------
export function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="mx-8 flex flex-col items-center py-14 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-[20px] bg-[var(--fill)] text-[color:var(--ink-2)]">
        <Icon size={30} />
      </div>
      <div className="text-[20px] font-semibold">{title}</div>
      {text && <p className="mt-1.5 max-w-xs text-[15px] text-[color:var(--ink-2)]">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
