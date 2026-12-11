import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useMemo } from 'react'
import { haptic } from '@/lib/haptics'
import { Portal } from '@/ui'
import { tierOf } from './ranks'

/**
 * Rank emblem. Every tier looks a bit richer than the one before:
 * Eisen/Bronze/Silber plain metal, Gold gets laurel leaves, Platin and Diamant a gem,
 * Elite a crown. A light sweep runs over the metal.
 */
export function Emblem({ score, size = 76, glow = false, shine = true }: { score: number; size?: number; glow?: boolean; shine?: boolean }) {
  const t = tierOf(score)
  const id = useId().replace(/:/g, '')
  const neutral = t.index === 0
  const c = t.color
  const hex = (r: number, cy = 62) => Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2
    return `${60 + r * Math.cos(a)},${cy + r * Math.sin(a)}`
  }).join(' ')
  const leaves = t.index >= 4
  const gem = t.index >= 5 && t.index < 7
  const crown = t.index === 7
  return (
    <span className="relative inline-block shrink-0 align-middle" style={{ width: size, height: size }}>
    <svg width={size} height={size} viewBox="0 0 120 120" className="block" style={glow ? { filter: `drop-shadow(0 0 ${size / 7}px ${c})` } : undefined} aria-label={t.label} role="img">
      <defs>
        <linearGradient id={`m${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`color-mix(in srgb, ${c} 45%, white)`} />
          <stop offset="0.45" stopColor={c} />
          <stop offset="0.7" stopColor={`color-mix(in srgb, ${c} 70%, black)`} />
          <stop offset="1" stopColor={`color-mix(in srgb, ${c} 80%, white)`} />
        </linearGradient>
        <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={`color-mix(in srgb, ${c} 80%, white)`} />
          <stop offset="1" stopColor={`color-mix(in srgb, ${c} 55%, black)`} />
        </linearGradient>
      </defs>

      {leaves && (
        <g fill={`url(#f${id})`} opacity="0.95">
          {[118, 138, 158, 178, 198].map((deg) => {
            const a = (deg * Math.PI) / 180
            const x = 60 + 51 * Math.cos(a)
            const y = 62 + 51 * Math.sin(a)
            return (
              <g key={deg}>
                <ellipse cx={x} cy={y} rx="4.5" ry="9.5" transform={`rotate(${deg} ${x} ${y})`} />
                <ellipse cx={120 - x} cy={y} rx="4.5" ry="9.5" transform={`rotate(${-deg} ${120 - x} ${y})`} />
              </g>
            )
          })}
        </g>
      )}

      {/* metal body */}
      <polygon points={hex(48)} fill={neutral ? 'var(--fill)' : `url(#m${id})`} />
      <polygon points={hex(41)} fill={neutral ? 'var(--fill)' : `url(#f${id})`} stroke={neutral ? 'var(--line)' : 'rgba(255,255,255,0.45)'} strokeWidth="1.5" />
      {!neutral && <polygon points={hex(33)} fill="none" stroke="rgba(0,0,0,0.18)" strokeWidth="1.5" />}

      {gem && (
        <g>
          <polygon points="60,4 70,14 60,24 50,14" fill={t.index === 6 ? '#b9d4ff' : '#9ff3ea'} stroke="white" strokeWidth="1.5" />
          <polygon points="60,4 70,14 60,14" fill="rgba(255,255,255,0.55)" />
        </g>
      )}
      {crown && (
        <g>
          <polygon points="42,22 46,6 54,16 60,2 66,16 74,6 78,22" fill="#ffd34d" stroke="#fff3c4" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="60" cy="3" r="2.5" fill="#ff5c8a" />
        </g>
      )}

      <text x="60" y={neutral ? 73 : 72} textAnchor="middle" fontSize={crown ? 34 : 28} fontWeight="900" fill={neutral ? 'var(--ink-3)' : 'rgba(0,0,0,0.62)'} style={{ fontFamily: 'ui-rounded, system-ui' }}>
        {neutral ? '?' : crown ? '★' : t.roman}
      </text>
    </svg>
    {/* light sweep over the metal: a CSS transform, so it costs the main thread nothing */}
    {!neutral && shine && (
      <span className="pointer-events-none absolute inset-0 overflow-hidden" style={{ clipPath: 'polygon(50% 15%, 81.75% 33.33%, 81.75% 70%, 50% 88.33%, 18.25% 70%, 18.25% 33.33%)' }} aria-hidden>
        <span className="emblem-sweep absolute inset-y-[-10%] left-0 w-[34%]" />
      </span>
    )}
    </span>
  )
}

export interface CelebrationData {
  kind: 'rank' | 'level' | 'skill'
  title: string
  subtitle: string
  score?: number
  level?: number
  color: string
}

/** Full-screen celebration: rays, burst particles, the emblem springs in. */
export function Celebration({ data, onClose }: { data: CelebrationData | null; onClose: () => void }) {
  useEffect(() => {
    if (data) haptic('heavy')
  }, [data])
  const particles = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ a: (i / 22) * Math.PI * 2 + Math.random() * 0.3, d: 110 + Math.random() * 90, s: 4 + Math.random() * 6, delay: Math.random() * 0.15 })), [data])
  return (
    <Portal>
      <AnimatePresence>
        {data && (
          <motion.div className="fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-hidden bg-black/90 px-8 text-center text-white" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { haptic(); onClose() }}>
            {/* rotating light rays: grow in once, then turn slowly (both on the graphics chip) */}
            <motion.div
              className="pointer-events-none absolute h-[140vmax] w-[140vmax]"
              initial={{ transform: 'scale(0.6)', opacity: 0 }}
              animate={{ transform: 'scale(1)', opacity: 1 }}
              transition={{ transform: { duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }, opacity: { duration: 0.6 } }}
            >
              <div
                className="h-full w-full animate-[spin_30s_linear_infinite]"
                style={{ background: `repeating-conic-gradient(from 0deg, color-mix(in srgb, ${data.color} 22%, transparent) 0deg 8deg, transparent 8deg 22deg)`, maskImage: 'radial-gradient(circle, black 0%, transparent 45%)', WebkitMaskImage: 'radial-gradient(circle, black 0%, transparent 45%)' }}
              />
            </motion.div>
            <div className="relative grid place-items-center">
              {particles.map((p, i) => (
                <motion.span
                  key={i}
                  className="absolute rounded-full"
                  style={{ width: p.s, height: p.s, background: i % 3 ? data.color : 'white' }}
                  initial={{ transform: 'translate3d(0px, 0px, 0) scale(1)', opacity: 1 }}
                  animate={{ transform: `translate3d(${Math.cos(p.a) * p.d}px, ${Math.sin(p.a) * p.d}px, 0) scale(0.4)`, opacity: 0 }}
                  transition={{ duration: 1.1, delay: 0.25 + p.delay, ease: [0.1, 0.8, 0.3, 1] }}
                />
              ))}
              <motion.div initial={{ transform: 'scale(0.2) rotate(-25deg)', opacity: 0 }} animate={{ transform: 'scale(1) rotate(0deg)', opacity: 1 }} transition={{ type: 'spring', damping: 11, stiffness: 160, delay: 0.1 }}>
                {data.kind === 'rank' && data.score !== undefined ? (
                  <Emblem score={data.score} size={168} glow />
                ) : (
                  <div className="grid h-[150px] w-[150px] place-items-center rounded-[40px] text-white" style={{ background: data.color, boxShadow: `0 0 0 6px color-mix(in srgb, ${data.color} 35%, transparent), 0 20px 60px color-mix(in srgb, ${data.color} 60%, transparent)` }}>
                    <span className="num text-center leading-none">
                      {data.level !== undefined && <span className="block text-[18px] font-semibold opacity-85">Level</span>}
                      <span className="block text-[68px] font-black">{data.level ?? '★'}</span>
                    </span>
                  </div>
                )}
              </motion.div>
            </div>
            <motion.div className="relative mt-8" initial={{ transform: 'translate3d(0px, 20px, 0)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0)', opacity: 1 }} transition={{ delay: 0.45, duration: 0.4 }}>
              <div className="text-[16px] font-semibold text-white/60">{data.kind === 'rank' ? 'Neuer Rang' : data.kind === 'skill' ? 'Skill' : 'Level aufgestiegen'}</div>
              <div className="title-round mt-1 text-[42px] font-black leading-tight" style={{ color: data.color }}>{data.title}</div>
              <div className="mt-2 text-[16px] text-white/75">{data.subtitle}</div>
            </motion.div>
            <motion.div className="relative mt-10 text-[14px] text-white/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}>Tippen zum Fortfahren</motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Portal>
  )
}
