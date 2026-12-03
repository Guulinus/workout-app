import { Dices } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useProfile } from '@/app/hooks'
import { db } from '@/db/db'
import { haptic } from '@/lib/haptics'
import { Chip, Screen, cx } from '@/ui'
import { Avatar } from './Avatar'
import { BACKGROUNDS, BEARDS, BUILDS, EXTRAS, EYES, FACES, HAIRS, HAIR_COLORS, MOUTHS, OUTFITS, OUTFIT_COLORS, SKINS, avatarOf, randomAvatar, type AvatarConfig } from './config'

type Tab = 'body' | 'hair' | 'face' | 'outfit' | 'extra' | 'bg'
const TABS: { id: Tab; label: string }[] = [
  { id: 'body', label: 'Körper' },
  { id: 'hair', label: 'Haare' },
  { id: 'face', label: 'Gesicht' },
  { id: 'outfit', label: 'Outfit' },
  { id: 'extra', label: 'Extras' },
  { id: 'bg', label: 'Hintergrund' },
]

function Title({ children }: { children: React.ReactNode }) {
  return <h3 className="mx-5 mb-2 mt-5 text-[13px] font-medium text-[color:var(--ink-2)]">{children}</h3>
}

/** One option, shown on your own avatar so you see exactly what you get. */
function Tiles<K extends keyof AvatarConfig>({ a, k, options, set, head }: { a: AvatarConfig; k: K; options: { value: AvatarConfig[K]; label: string }[]; set: (p: Partial<AvatarConfig>) => void; head?: boolean }) {
  return (
    <div className="mx-4 grid grid-cols-4 gap-2.5">
      {options.map((o) => {
        const on = a[k] === o.value
        return (
          <button key={String(o.value)} onClick={() => set({ [k]: o.value } as Partial<AvatarConfig>)} aria-pressed={on} className="press flex flex-col items-center gap-1">
            <span className={cx('block rounded-full p-[3px] transition-shadow', on ? 'shadow-[0_0_0_2.5px_var(--accent)]' : 'shadow-[0_0_0_1px_var(--line)]')}>
              <Avatar config={{ ...a, [k]: o.value }} size={66} focus={head ? 'head' : 'bust'} />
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
          className={cx('press h-10 w-10 shrink-0 rounded-full ring-offset-2 ring-offset-[var(--bg)] transition-shadow', value === i ? 'ring-[2.5px] ring-[var(--accent)]' : 'ring-1 ring-[color:var(--line)]')}
          style={{ background: Array.isArray(c) ? `linear-gradient(160deg, ${c[0]}, ${c[1]})` : c }}
        />
      ))}
    </div>
  )
}

export function AvatarScreen() {
  const profile = useProfile()
  const [a, setA] = useState<AvatarConfig | null>(null)
  const [tab, setTab] = useState<Tab>('body')
  const [spin, setSpin] = useState(0)
  if (!a && profile) setA(avatarOf(profile))

  // saved a moment after the last change, so quick taps do not each write
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const latest = useRef<AvatarConfig | null>(null)
  const save = (next: AvatarConfig) => {
    latest.current = next
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void db.profile.update('me', { avatar: next }), 300)
  }
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      if (latest.current) void db.profile.update('me', { avatar: latest.current })
    },
    [],
  )

  if (!a) return <Screen title="Avatar" back="Profil">{null}</Screen>
  const set = (p: Partial<AvatarConfig>) => {
    haptic('light')
    const next = { ...a, ...p }
    setA(next)
    save(next)
  }
  const shuffle = () => {
    haptic('medium')
    const next = randomAvatar(Math.random() < 0.5)
    setSpin((s) => s + 1)
    setA(next)
    save(next)
  }

  return (
    <Screen title="Avatar" back="Profil">
      <div className="relative mx-auto mt-1 grid w-fit place-items-center">
        <motion.div key={spin} initial={spin ? { scale: 0.9, rotate: -6 } : false} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', damping: 12, stiffness: 260 }} className="rounded-full shadow-[0_18px_40px_-18px_rgba(0,0,0,0.45)]">
          <Avatar config={a} size={188} />
        </motion.div>
        <button onClick={shuffle} aria-label="Zufälliger Avatar" className="press absolute -bottom-1 -right-1 grid h-12 w-12 place-items-center rounded-full bg-[var(--surface-base)] text-[color:var(--accent)] shadow-[0_6px_18px_-6px_rgba(0,0,0,0.35)] ring-1 ring-[color:var(--line)]">
          <Dices size={22} />
        </button>
      </div>

      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto px-4 pb-1">
        {TABS.map((t) => (
          <Chip key={t.id} active={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</Chip>
        ))}
      </div>

      {tab === 'body' && (
        <>
          <Title>Hautton</Title>
          <Swatches label="Hautton" colors={SKINS.map((s) => s[0])} value={a.skin} onPick={(i) => set({ skin: i })} />
          <Title>Statur</Title>
          <Tiles a={a} k="build" options={BUILDS} set={set} />
          <Title>Gesichtsform</Title>
          <Tiles a={a} k="face" options={FACES} set={set} head />
        </>
      )}
      {tab === 'hair' && (
        <>
          <Title>Haarfarbe</Title>
          <Swatches label="Haarfarbe" colors={HAIR_COLORS} value={a.hairColor} onPick={(i) => set({ hairColor: i })} />
          <Title>Frisur</Title>
          <Tiles a={a} k="hair" options={HAIRS} set={set} head />
          <Title>Bart</Title>
          <Tiles a={a} k="beard" options={BEARDS} set={set} head />
        </>
      )}
      {tab === 'face' && (
        <>
          <Title>Augen</Title>
          <Tiles a={a} k="eyes" options={EYES} set={set} head />
          <Title>Mund</Title>
          <Tiles a={a} k="mouth" options={MOUTHS} set={set} head />
        </>
      )}
      {tab === 'outfit' && (
        <>
          <Title>Farbe</Title>
          <Swatches label="Outfit-Farbe" colors={OUTFIT_COLORS} value={a.outfitColor} onPick={(i) => set({ outfitColor: i })} />
          <Title>Oberteil</Title>
          <Tiles a={a} k="outfit" options={OUTFITS} set={set} />
        </>
      )}
      {tab === 'extra' && (
        <>
          <Title>Farbe</Title>
          <Swatches label="Extra-Farbe" colors={OUTFIT_COLORS} value={a.extraColor} onPick={(i) => set({ extraColor: i })} />
          <Title>Extra</Title>
          <Tiles a={a} k="extra" options={EXTRAS} set={set} />
        </>
      )}
      {tab === 'bg' && (
        <>
          <Title>Hintergrund</Title>
          <Swatches label="Hintergrund" colors={BACKGROUNDS} value={a.bg} onPick={(i) => set({ bg: i })} />
        </>
      )}
      <p className="mx-8 mt-6 text-center text-[13px] text-[color:var(--ink-3)]">Wird automatisch gespeichert.</p>
    </Screen>
  )
}
