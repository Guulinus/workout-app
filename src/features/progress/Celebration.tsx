import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useMemo } from 'react'
import { haptic } from '@/lib/haptics'
import { Portal } from '@/ui'
import { tierOf } from './ranks'

/** Hexagon emblem with a metallic gradient in the tier colour. */
export function Emblem({ score, size = 76, glow = false }: { score: number; size?: number; glow?: boolean }) {
  const t = tierOf(score)
  const id = useId().replace(/:/g, '')
  const neutral = t.index === 0
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="shrink-0" style={glow ? { filter: `drop-shadow(0 0 ${size / 6}px ${t.color})` } : undefined} aria-label={t.label} role="img">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={`color-mix(in srgb, ${t.color} 55%, white)`} />
          <stop offset="0.55" stopColor={t.color} />
          <stop offset="1" stopColor={`color-mix(in srgb, ${t.color} 55%, black)`} />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="rgba(255,255,255,0.55)" />
          <stop offset="0.5" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>
      <polygon points="50,3 92,26 92,74 50,97 8,74 8,26" fill={neutral ? 'var(--fill)' : `url(#g${id})`} stroke={neutral ? 'var(--line)' : `color-mix(in srgb, ${t.color} 40%, white)`} strokeWidth="2" />
      <polygon points="50,14 82,32 82,68 50,86 18,68 18,32" fill="none" stroke={neutral ? 'var(--line)' : 'rgba(255,255,255,0.35)'} strokeWidth="2" />
      {!neutral && <polygon points="50,3 92,26 92,50 8,50 8,26" fill={`url(#s${id})`} opacity="0.5" />}
      <text x="50" y="58" textAnchor="middle" fontSize={t.index === 7 ? 30 : 24} fontWeight="900" fill={neutral ? 'var(--ink-3)' : 'rgba(0,0,0,0.6)'} style={{ fontFamily: 'ui-rounded, system-ui' }}>
        {neutral ? '?' : t.index === 7 ? '★' : t.roman}
      </text>
    </svg>
  )
}

export interface CelebrationData {
  kind: 'rank' | 'level'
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
          <motion.div className="fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-hidden bg-black/85 px-8 text-center text-white backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { haptic(); onClose() }}>
            {/* rotating light rays */}
            <motion.div
              className="pointer-events-none absolute h-[140vmax] w-[140vmax]"
              style={{ background: `repeating-conic-gradient(from 0deg, color-mix(in srgb, ${data.color} 22%, transparent) 0deg 8deg, transparent 8deg 22deg)`, maskImage: 'radial-gradient(circle, black 0%, transparent 45%)', WebkitMaskImage: 'radial-gradient(circle, black 0%, transparent 45%)' }}
              initial={{ rotate: 0, scale: 0.6, opacity: 0 }}
              animate={{ rotate: 360, scale: 1, opacity: 1 }}
              transition={{ rotate: { duration: 30, repeat: Infinity, ease: 'linear' }, scale: { duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }, opacity: { duration: 0.6 } }}
            />
            <div className="relative grid place-items-center">
              {particles.map((p, i) => (
                <motion.span
                  key={i}
                  className="absolute rounded-full"
                  style={{ width: p.s, height: p.s, background: i % 3 ? data.color : 'white' }}
                  initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                  animate={{ x: Math.cos(p.a) * p.d, y: Math.sin(p.a) * p.d, opacity: 0, scale: 0.4 }}
                  transition={{ duration: 1.1, delay: 0.25 + p.delay, ease: [0.1, 0.8, 0.3, 1] }}
                />
              ))}
              <motion.div initial={{ scale: 0.2, rotate: -25, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', damping: 11, stiffness: 160, delay: 0.1 }}>
                {data.kind === 'rank' && data.score !== undefined ? (
                  <Emblem score={data.score} size={168} glow />
                ) : (
                  <div className="grid h-[150px] w-[150px] place-items-center rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${data.color} 50%, white), ${data.color} 60%, color-mix(in srgb, ${data.color} 50%, black))`, boxShadow: `0 0 60px ${data.color}` }}>
                    <span className="num text-[64px] font-black text-black/70">{data.level}</span>
                  </div>
                )}
              </motion.div>
            </div>
            <motion.div className="relative mt-8" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.45, duration: 0.4 }}>
              <div className="text-[16px] font-semibold text-white/60">{data.kind === 'rank' ? 'Neuer Rang' : 'Level aufgestiegen'}</div>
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
