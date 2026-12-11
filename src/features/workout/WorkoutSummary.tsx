import { animate, motion } from 'motion/react'
import { Clock, Dumbbell, Layers, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Celebration, Emblem, type CelebrationData } from '@/features/progress/Celebration'
import { TIERS, step, tierOf } from '@/features/progress/ranks'
import type { XpBreakdown } from '@/features/progress/xp'
import { levelFromXp } from '@/features/progress/xp'
import { Button } from '@/ui'
import type { ProgressNote } from './workoutStore'

export interface SummaryData {
  notes: ProgressNote[]
  minutes: number
  sets: number
  volume: number
  xp: XpBreakdown
  xpBefore: number
  rankBefore: number
  rankAfter: number
  celebrations: CelebrationData[]
}

function CountUp({ to, delay = 0, className }: { to: number; delay?: number; className?: string }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    const c = animate(0, to, { duration: 1.1, delay, ease: [0.2, 0.8, 0.2, 1], onUpdate: (x) => setV(Math.round(x)) })
    return () => c.stop()
  }, [to, delay])
  return <span className={className}>{v.toLocaleString('de-CH')}</span>
}

export function WorkoutSummary({ data, onDone }: { data: SummaryData; onDone: () => void }) {
  const before = levelFromXp(data.xpBefore)
  const after = levelFromXp(data.xpBefore + data.xp.total)
  const [queue, setQueue] = useState<CelebrationData[]>([])
  // celebrations appear after the stats had a moment to count up
  useEffect(() => {
    const t = setTimeout(() => setQueue(data.celebrations), 1600)
    return () => clearTimeout(t)
  }, [data.celebrations])
  const rank = tierOf(data.rankAfter)
  const rankBefore = tierOf(data.rankBefore)
  const stats = [
    { icon: Clock, v: data.minutes, l: 'Minuten' },
    { icon: Layers, v: data.sets, l: 'Sätze' },
    { icon: Dumbbell, v: data.volume, l: 'kg bewegt' },
  ]
  return (
    <div className="pt-safe pb-safe flex flex-1 flex-col">
      <div className="scroll-area flex-1 px-4">
        <motion.h1 className="title-round mt-10 text-center text-[34px] font-black" initial={{ transform: 'translate3d(0px, 16px, 0) scale(1) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} transition={{ duration: 0.4 }}>
          Training geschafft
        </motion.h1>

        {/* XP hero */}
        <motion.section className="mt-6 overflow-hidden rounded-[24px] p-5 text-white" style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 85%, black), color-mix(in srgb, var(--accent) 55%, #000))' }} initial={{ transform: 'translate3d(0px, 0px, 0) scale(0.9) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} transition={{ type: 'spring', damping: 16, delay: 0.1 }}>
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white/80"><Zap size={16} /> Erfahrung</div>
          <div className="num mt-1 text-[56px] font-black leading-none">+<CountUp to={data.xp.total} delay={0.3} /> <span className="text-[24px]">XP</span></div>
          <div className="mt-4 flex items-baseline justify-between text-[14px] font-semibold">
            <span>Level {after.level}</span>
            <span className="num text-white/75">{after.into} / {after.need} XP</span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/25">
            <motion.div className="h-full rounded-full bg-white" initial={{ width: `${after.level > before.level ? 0 : (before.into / before.need) * 100}%` }} animate={{ width: `${(after.into / after.need) * 100}%` }} transition={{ duration: 1.2, delay: 0.5, ease: [0.2, 0.8, 0.2, 1] }} />
          </div>
          <div className="mt-1.5 text-[13px] font-medium text-white/80">
            {after.level > before.level ? `Aufgestiegen: Level ${before.level} → ${after.level}` : `Noch ${after.need - after.into} XP bis Level ${after.level + 1}`}
          </div>
          <div className="mt-3 space-y-1 border-t border-white/15 pt-3">
            {data.xp.parts.map((p, i) => (
              <motion.div key={p.label} className="flex justify-between text-[14px] text-white/85" initial={{ transform: 'translate3d(-10px, 0px, 0) scale(1) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} transition={{ delay: 0.6 + i * 0.12 }}>
                <span>{p.label}</span>
                <span className="num font-semibold">+{p.xp}</span>
              </motion.div>
            ))}
          </div>
        </motion.section>

        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {stats.map((s, i) => (
            <motion.div key={s.l} className="rounded-[18px] bg-[var(--surface)] p-3 text-center shadow-[var(--shadow-soft)]" initial={{ transform: 'translate3d(0px, 20px, 0) scale(1) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} transition={{ delay: 0.25 + i * 0.1 }}>
              <s.icon size={18} className="mx-auto text-[color:var(--ink-3)]" />
              <CountUp to={s.v} delay={0.35 + i * 0.1} className="num mt-1 block text-[26px] font-bold" />
              <div className="text-[12px] text-[color:var(--ink-2)]">{s.l}</div>
            </motion.div>
          ))}
        </div>

        <motion.section className="mt-3 flex items-center gap-4 rounded-[18px] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]" initial={{ transform: 'translate3d(0px, 20px, 0) scale(1) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} transition={{ delay: 0.6 }}>
          <Emblem score={data.rankAfter} size={56} />
          <div className="min-w-0 flex-1">
            <div className="text-[13px] text-[color:var(--ink-2)]">Dein Rang</div>
            <div className="text-[20px] font-bold leading-tight" style={{ color: rank.color }}>{rank.label}</div>
            {rank.index < TIERS.length - 1 && (
              <>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--fill)]">
                  <motion.div className="h-full rounded-full" style={{ background: rank.color }} initial={{ width: `${rankBefore.index === rank.index ? rankBefore.progress * 100 : 0}%` }} animate={{ width: `${Math.max(3, rank.progress * 100)}%` }} transition={{ duration: 1, delay: 0.8, ease: [0.2, 0.8, 0.2, 1] }} />
                </div>
                <div className="mt-1 text-[12px] text-[color:var(--ink-3)]">
                  {data.rankAfter > data.rankBefore + 1e-6 ? `Näher an ${TIERS[rank.index + 1].name}: ${Math.round(rank.progress * 100)} %` : `Steigt mit einem neuen Bestwert, ${Math.round(rank.progress * 100)} % bis ${TIERS[rank.index + 1].name}`}
                </div>
              </>
            )}
          </div>
          {step(data.rankAfter) > step(data.rankBefore) && (() => { const n = step(data.rankAfter) - step(data.rankBefore); return <span className="num rounded-full bg-[color-mix(in_srgb,var(--color-sage)_18%,transparent)] px-2.5 py-1 text-[13px] font-semibold text-[color:var(--color-sage)]">+{n} {n === 1 ? "Stufe" : "Stufen"}</span> })()}
        </motion.section>

        {data.notes.length > 0 && (
          <motion.section className="mt-3 rounded-[18px] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]" initial={{ transform: 'translate3d(0px, 20px, 0) scale(1) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} transition={{ delay: 0.75 }}>
            <div className="mb-2 text-[13px] font-medium text-[color:var(--ink-2)]">Fürs nächste Mal</div>
            {data.notes.map((n, i) => (
              <div key={i} className="flex items-baseline justify-between gap-3 border-t border-[color:var(--line)] py-2 first:border-t-0">
                <span className="truncate text-[15px] font-medium">{n.title}</span>
                <span className="shrink-0 text-[14px] text-[color:var(--color-sage)]">{n.message}</span>
              </div>
            ))}
          </motion.section>
        )}
      </div>
      <div className="px-4 pb-3 pt-2">
        <Button className="w-full" onClick={onDone}>Fertig</Button>
      </div>
      <Celebration data={queue[0] ?? null} onClose={() => setQueue((q) => q.slice(1))} />
    </div>
  )
}
