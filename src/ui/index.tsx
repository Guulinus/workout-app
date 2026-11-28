import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { ChevronLeft, ChevronRight, Minus, Plus, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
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
    <section className={cx('enter mx-4 mt-6', className)}>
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
            value === o.value ? 'bg-[var(--surface)] shadow-sm dark:bg-[#636366]' : 'text-[color:var(--ink)]',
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

export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  const controls = useDragControls()
  return (
    <Portal>
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-label={title}
            className="pb-safe absolute inset-x-0 bottom-0 flex max-h-[92vh] flex-col rounded-t-[22px] bg-[var(--bg)]"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 340 }}
            drag="y"
            dragListener={false}
            dragControls={controls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => (i.offset.y > 120 || i.velocity.y > 600) && onClose()}
          >
            <div className="flex shrink-0 cursor-grab touch-none flex-col items-center pt-2" onPointerDown={(e) => controls.start(e)}>
              <span className="h-[5px] w-9 rounded-full bg-[var(--ink-3)] opacity-50" />
              {title && <div className="pb-1 pt-3 text-[17px] font-semibold">{title}</div>}
            </div>
            <div className="scroll-area flex-1 pb-4">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
    </Portal>
  )
}

// ---------------------------------------------------------------------------
// Progress rings
// ---------------------------------------------------------------------------
export function Rings({ rings, size = 132, stroke = 14 }: { rings: { value: number; color: string; label?: string }[]; size?: number; stroke?: number }) {
  const gap = 3
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={rings.map((r) => `${r.label}: ${Math.round(r.value * 100)}%`).join(', ')}>
      {rings.map((r, i) => {
        const radius = size / 2 - stroke / 2 - i * (stroke + gap)
        const c = 2 * Math.PI * radius
        const v = Math.max(0, Math.min(1, r.value))
        return (
          <g key={i} transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={r.color} strokeOpacity={0.18} strokeWidth={stroke} />
            <motion.circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={r.color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              initial={{ strokeDashoffset: c }}
              animate={{ strokeDashoffset: c * (1 - v) }}
              transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1], delay: 0.1 + i * 0.12 }}
            />
          </g>
        )
      })}
    </svg>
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
