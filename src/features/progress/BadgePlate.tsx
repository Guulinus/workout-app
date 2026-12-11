import { CalendarDays, Camera, Flag, Moon, PersonStanding, Shield, Sparkles, Star, Sunrise, Target, Trophy, type LucideIcon } from 'lucide-react'
import { cx } from '@/ui'
import type { Badge } from './stats'

// Badges are weight plates: the rim shows the grade (bronze, silver, gold), the face carries
// the badge's own number ("25" trainings, "100" tonnes) or a symbol. No two look alike.

/** What is stamped on each plate. */
const MARK: Record<string, string | LucideIcon> = {
  first: Flag, w10: '10', w25: '25', w50: '50', w100: '100', w250: '250', min1000: '1000', week5: '5×', weekend: CalendarDays,
  cam10: Camera, cam100: '100', clean25: '25', early: Sunrise, late: Moon,
  s2: '2', s4: '4', s8: '8', s12: '12', s26: '26',
  pr1: Trophy, pr10: '10', pr50: '50', vol10: '10t', vol100: '100t', vol500: '500t',
  push100: '100', push1000: '1k', push5000: '5k', squat1000: '1k', jack1000: '1k', situp500: '500',
  food7: '7', food30: '30', protein7: '7', protein30: '30', water7: '7', water30: '30',
  lv5: '5', lv10: '10', lv25: '25', rBronze: Shield, rSilver: Shield, rGold: Shield, rPlat: Shield,
  skill1: Sparkles, skill10: '10', skillDone: Star, skill3: '3', ch1: Target, ch5: '5',
  habit7: '7', habit30: '30', perfect10: '10', posture1: PersonStanding,
}

/** Small word under the number, so "10" says what it counts. */
const UNIT: Record<Badge['group'], string> = { training: 'Training', consistency: 'Wochen', strength: 'Kraft', nutrition: 'Tage', progress: 'Level' }
const UNIT_BY_ID: Record<string, string> = {
  w10: 'Trainings', w25: 'Trainings', w50: 'Trainings', w100: 'Trainings', w250: 'Trainings', min1000: 'Minuten', week5: 'pro Woche',
  cam100: 'Kamera', clean25: 'sauber', pr10: 'Rekorde', pr50: 'Rekorde', vol10: 'bewegt', vol100: 'bewegt', vol500: 'bewegt',
  push100: 'Liegest.', push1000: 'Liegest.', push5000: 'Liegest.', squat1000: 'Kniebeug.', jack1000: 'Hampelm.', situp500: 'Sit-ups',
  protein7: 'Protein', protein30: 'Protein', water7: 'Wasser', water30: 'Wasser', skill10: 'Stufen', skill3: 'Skills', ch5: 'Siege',
  habit7: 'Tage', habit30: 'Tage', perfect10: 'perfekt',
}

/** rim, face and stamp colour per grade */
const METAL = {
  1: { rim: '#8a5434', face: '#c98a5e', ink: '#5a321b' },
  2: { rim: '#7d8790', face: '#c6ced6', ink: '#47515a' },
  3: { rim: '#a67c1e', face: '#efc75e', ink: '#6b4c08' },
} as const
const RANK_FACE: Record<string, string> = { rBronze: '#c98a5e', rSilver: '#c6ced6', rGold: '#efc75e', rPlat: '#9fd8e6' }

const TICKS = Array.from({ length: 36 }, (_, i) => (i / 36) * Math.PI * 2)

export function BadgePlate({ b, size = 64 }: { b: Badge; size?: number }) {
  const m = METAL[b.tier]
  const mark = MARK[b.id] ?? Star
  const on = b.unlocked
  const face = on ? (RANK_FACE[b.id] ?? m.face) : 'var(--fill)'
  const rim = on ? m.rim : 'color-mix(in srgb, var(--ink) 9%, var(--surface))'
  const ink = on ? m.ink : 'var(--ink-3)'
  const unit = typeof mark === 'string' ? (UNIT_BY_ID[b.id] ?? UNIT[b.group]) : undefined
  const big = typeof mark === 'string' && mark.length >= 4
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full" aria-hidden>
        <circle cx="32" cy="32" r="31" fill={rim} />
        {/* knurled rim, like the edge of a real plate */}
        {TICKS.map((a, i) => (
          <line key={i} x1={32 + Math.cos(a) * 27.6} y1={32 + Math.sin(a) * 27.6} x2={32 + Math.cos(a) * 30.2} y2={32 + Math.sin(a) * 30.2} stroke={on ? 'rgba(255,255,255,0.28)' : 'var(--line)'} strokeWidth="1" />
        ))}
        <circle cx="32" cy="32" r="26" fill={face} />
        <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="1" />
        <circle cx="32" cy="32" r="22.5" fill="none" stroke={on ? 'rgba(255,255,255,0.4)' : 'var(--line)'} strokeWidth="0.8" strokeDasharray="0.9 2.1" />
        {!on && b.progress > 0 && (
          <circle cx="32" cy="32" r="31" fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" strokeDasharray={`${b.progress * 194.8} 194.8`} transform="rotate(-90 32 32)" />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ color: ink, textShadow: on ? '0 1px 0 rgba(255,255,255,0.45)' : undefined }}>
        {typeof mark === 'string' ? (
          <>
            <span className="num font-black leading-none" style={{ fontSize: size * (big ? 0.25 : 0.32) }}>{mark}</span>
            {size >= 56 && unit && <span className="mt-[1px] font-semibold leading-none opacity-80" style={{ fontSize: Math.max(7, size * 0.12) }}>{unit}</span>}
          </>
        ) : (
          (() => {
            const Icon = mark
            return <Icon size={size * 0.38} strokeWidth={2.3} style={on ? { filter: 'drop-shadow(0 1px 0 rgba(255,255,255,0.45))' } : undefined} />
          })()
        )}
      </div>
    </div>
  )
}

/** Plate with its title (and description on the full list). */
export function BadgeTile({ b, small }: { b: Badge; small?: boolean }) {
  return (
    <div className={cx('flex flex-col items-center text-center', small ? 'w-[84px] shrink-0' : '')}>
      <BadgePlate b={b} size={small ? 64 : 72} />
      <div className={cx('mt-1.5 text-[13px] font-semibold leading-tight', !b.unlocked && 'text-[color:var(--ink-2)]')}>{b.title}</div>
      {!small && <div className="mt-0.5 text-[12px] leading-tight text-[color:var(--ink-3)]">{b.unlocked ? b.text : `${b.text}, ${Math.round(b.progress * 100)} %`}</div>}
    </div>
  )
}
