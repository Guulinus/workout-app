import { Dices, Lock } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useProfile, useSessions } from '@/app/hooks'
import { db } from '@/db/db'
import { haptic } from '@/lib/haptics'
import { Chip, Screen, cx } from '@/ui'
import { levelFromXp, totalXp } from '@/features/progress/xp'
import { Avatar } from './Avatar'
import {
  BACKGROUNDS, BEARDS, BG_STYLES, BROWS, BUILDS, COLORS, DETAILS, EARS, EYES, EYEWEAR, EYE_COLORS, FACES, HAIRS, HAIR_COLORS, HEADGEAR,
  LIP_COLORS, MOUTHS, NECKS, NOSES, OUTFITS, PRINTS, SKINS, avatarOf, randomAvatar, unlockLevel, type AvatarConfig,
} from './config'

type Tab = 'body' | 'face' | 'eyes' | 'mouth' | 'hair' | 'beard' | 'outfit' | 'gear' | 'bg'
const TABS: { id: Tab; label: string }[] = [
  { id: 'body', label: 'Körper' },
  { id: 'face', label: 'Gesicht' },
  { id: 'eyes', label: 'Augen' },
  { id: 'mouth', label: 'Mund' },
  { id: 'hair', label: 'Haare' },
  { id: 'beard', label: 'Bart' },
  { id: 'outfit', label: 'Outfit' },
  { id: 'gear', label: 'Accessoires' },
  { id: 'bg', label: 'Hintergrund' },
]

function Title({ children }: { children: React.ReactNode }) {
  return <h3 className="mx-5 mb-2 mt-5 text-[13px] font-medium text-[color:var(--ink-2)]">{children}</h3>
}

type Set = (p: Partial<AvatarConfig>) => void

/** One option, shown on your own avatar so you see exactly what you get. Locked ones show the level they open at. */
function Tiles<K extends keyof AvatarConfig>({ a, k, options, set, head, level, onLocked }: { a: AvatarConfig; k: K; options: { value: AvatarConfig[K]; label: string }[]; set: Set; head?: boolean; level: number; onLocked: (lv: number) => void }) {
  return (
    <div className="mx-4 grid grid-cols-4 gap-2.5">
      {options.map((o) => {
        const on = a[k] === o.value
        const need = unlockLevel(k, o.value)
        const locked = need > level
        return (
          <button key={String(o.value)} onClick={() => (locked ? onLocked(need) : set({ [k]: o.value } as Partial<AvatarConfig>))} aria-pressed={on} className="press relative flex flex-col items-center gap-1">
            <span className={cx('relative block rounded-full p-[3px] transition-shadow', on ? 'shadow-[0_0_0_2.5px_var(--accent)]' : 'shadow-[0_0_0_1px_var(--line)]')}>
              <span className={cx('block', locked && 'opacity-45 grayscale')}>
                <Avatar config={{ ...a, [k]: o.value }} size={66} focus={head ? 'head' : 'bust'} />
              </span>
              {locked && (
                <span className="absolute -bottom-1 left-1/2 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full bg-[var(--surface-base)] px-1.5 py-0.5 text-[10px] font-semibold text-[color:var(--ink-2)] shadow ring-1 ring-[color:var(--line)]">
                  <Lock size={9} strokeWidth={2.6} /> Lv {need}
                </span>
              )}
            </span>
            <span className={cx('max-w-full truncate text-[12px] font-medium', on ? 'text-[color:var(--accent)]' : 'text-[color:var(--ink-2)]')}>{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

function Swatches({ colors, value, onPick, label }: { colors: (string | [string, string])[]; value: number; onPick: (i: number) => void; label: string }) {
  return (
    <div className="no-scrollbar flex gap-2.5 overflow-x-auto px-4 py-1">
      {colors.map((c, i) => (
        <button
          key={i}
          onClick={() => onPick(i)}
          aria-label={`${label} ${i + 1}`}
          aria-pressed={value === i}
          className={cx('press grid h-10 w-10 shrink-0 place-items-center rounded-full ring-offset-2 ring-offset-[var(--bg)] transition-shadow', value === i ? 'ring-[2.5px] ring-[var(--accent)]' : 'ring-1 ring-[color:var(--line)]')}
          style={{ background: Array.isArray(c) ? `linear-gradient(160deg, ${c[0]}, ${c[1]})` : c || 'transparent' }}
        >
          {!c && <span className="text-[11px] text-[color:var(--ink-3)]">–</span>}
        </button>
      ))}
    </div>
  )
}

export function AvatarScreen() {
  const profile = useProfile()
  const sessions = useSessions()
  const level = sessions ? levelFromXp(totalXp(sessions)).level : 1
  const [a, setA] = useState<AvatarConfig | null>(null)
  const [tab, setTab] = useState<Tab>('body')
  const [spin, setSpin] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  if (!a && profile) setA(avatarOf(profile))

  // saved a moment after the last change, so quick taps do not each write
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const latest = useRef<AvatarConfig | null>(null)
  const save = (next: AvatarConfig) => {
    latest.current = next
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void db.profile.update('me', { avatar: next }), 300)
  }
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      clearTimeout(toastTimer.current)
      if (latest.current) void db.profile.update('me', { avatar: latest.current })
    },
    [],
  )

  if (!a) return <Screen title="Avatar" back="Profil">{null}</Screen>
  const set: Set = (p) => {
    haptic('light')
    const next = { ...a, ...p }
    setA(next)
    save(next)
  }
  const onLocked = (lv: number) => {
    haptic('medium')
    setToast(`Ab Level ${lv} freigeschaltet – du bist Level ${level}`)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2200)
  }
  const shuffle = () => {
    haptic('medium')
    const next = randomAvatar(Math.random() < 0.5, Math.random, level)
    setSpin((s) => s + 1)
    setA(next)
    save(next)
  }
  const t = { a, set, level, onLocked }

  return (
    <Screen title="Avatar" back="Profil">
      {/* preview and categories stay on top while you scroll through the options */}
      <div className="sticky top-0 z-10 -mt-1 bg-[var(--bg)]/85 pb-2 pt-1 backdrop-blur-xl">
        <div className="relative mx-auto grid w-fit place-items-center">
          <motion.div key={spin} initial={spin ? { transform: 'translate3d(0px, 0px, 0) scale(0.9) rotate(-6deg)' } : false} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)' }} transition={{ type: 'spring', damping: 12, stiffness: 260 }} className="rounded-full shadow-[0_18px_40px_-18px_rgba(0,0,0,0.45)]">
            <Avatar config={a} size={150} />
          </motion.div>
          <button onClick={shuffle} aria-label="Zufälliger Avatar" className="press absolute -bottom-1 -right-1 grid h-11 w-11 place-items-center rounded-full bg-[var(--surface-base)] text-[color:var(--accent)] shadow-[0_6px_18px_-6px_rgba(0,0,0,0.35)] ring-1 ring-[color:var(--line)]">
            <Dices size={21} />
          </button>
          <span className="absolute -left-2 bottom-0 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-bold text-white shadow">Lv {level}</span>
        </div>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4">
          {TABS.map((x) => (
            <Chip key={x.id} active={tab === x.id} onClick={() => setTab(x.id)}>{x.label}</Chip>
          ))}
        </div>
      </div>

      {tab === 'body' && (
        <>
          <Title>Hautton</Title>
          <Swatches label="Hautton" colors={SKINS.map((s) => s[0])} value={a.skin} onPick={(i) => set({ skin: i })} />
          <Title>Statur</Title>
          <Tiles {...t} k="build" options={BUILDS} />
        </>
      )}
      {tab === 'face' && (
        <>
          <Title>Gesichtsform</Title>
          <Tiles {...t} k="face" options={FACES} head />
          <Title>Nase</Title>
          <Tiles {...t} k="nose" options={NOSES} head />
          <Title>Details</Title>
          <Tiles {...t} k="detail" options={DETAILS} head />
        </>
      )}
      {tab === 'eyes' && (
        <>
          <Title>Augenfarbe</Title>
          <Swatches label="Augenfarbe" colors={EYE_COLORS} value={a.eyeColor} onPick={(i) => set({ eyeColor: i })} />
          <Title>Augen</Title>
          <Tiles {...t} k="eyes" options={EYES} head />
          <Title>Augenbrauen</Title>
          <Tiles {...t} k="brows" options={BROWS} head />
        </>
      )}
      {tab === 'mouth' && (
        <>
          <Title>Lippenfarbe</Title>
          <Swatches label="Lippenfarbe" colors={LIP_COLORS} value={a.lipColor} onPick={(i) => set({ lipColor: i })} />
          <Title>Mund</Title>
          <Tiles {...t} k="mouth" options={MOUTHS} head />
        </>
      )}
      {tab === 'hair' && (
        <>
          <Title>Haarfarbe</Title>
          <Swatches label="Haarfarbe" colors={HAIR_COLORS} value={a.hairColor} onPick={(i) => set({ hairColor: i })} />
          <Title>Frisur</Title>
          <Tiles {...t} k="hair" options={HAIRS} head />
        </>
      )}
      {tab === 'beard' && (
        <>
          <Title>Farbe (wie Haare)</Title>
          <Swatches label="Haarfarbe" colors={HAIR_COLORS} value={a.hairColor} onPick={(i) => set({ hairColor: i })} />
          <Title>Bart</Title>
          <Tiles {...t} k="beard" options={BEARDS} head />
        </>
      )}
      {tab === 'outfit' && (
        <>
          <Title>Farbe</Title>
          <Swatches label="Outfit-Farbe" colors={COLORS} value={a.outfitColor} onPick={(i) => set({ outfitColor: i })} />
          <Title>Oberteil</Title>
          <Tiles {...t} k="outfit" options={OUTFITS} />
          <Title>Akzentfarbe</Title>
          <Swatches label="Akzentfarbe" colors={COLORS} value={a.printColor} onPick={(i) => set({ printColor: i })} />
          <Title>Muster</Title>
          <Tiles {...t} k="print" options={PRINTS} />
        </>
      )}
      {tab === 'gear' && (
        <>
          <Title>Farbe</Title>
          <Swatches label="Accessoire-Farbe" colors={COLORS} value={a.headColor} onPick={(i) => set({ headColor: i })} />
          <Title>Kopf</Title>
          <Tiles {...t} k="head" options={HEADGEAR} head />
          <Title>Brille</Title>
          <Tiles {...t} k="eyewear" options={EYEWEAR} head />
          <Title>Hals</Title>
          <Tiles {...t} k="neck" options={NECKS} />
          <Title>Ohrringe</Title>
          <Tiles {...t} k="ears" options={EARS} head />
        </>
      )}
      {tab === 'bg' && (
        <>
          <Title>Farbe</Title>
          <Swatches label="Hintergrund" colors={BACKGROUNDS} value={a.bg} onPick={(i) => set({ bg: i })} />
          <Title>Muster</Title>
          <Tiles {...t} k="bgStyle" options={BG_STYLES} />
        </>
      )}
      <p className="mx-8 mt-6 text-center text-[13px] text-[color:var(--ink-3)]">Wird automatisch gespeichert. Trainiere, um mehr freizuschalten.</p>

      {toast && (
        <motion.div initial={{ transform: 'translate3d(0px, 12px, 0) scale(1) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} className="pointer-events-none fixed inset-x-0 bottom-28 z-50 mx-auto w-fit rounded-full bg-[var(--surface-base)] px-4 py-2 text-[13px] font-medium shadow-lg ring-1 ring-[color:var(--line)]">
          {toast}
        </motion.div>
      )}
    </Screen>
  )
}
