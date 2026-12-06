import { AnimatePresence, motion } from 'motion/react'
import { Bike, Check, ChevronLeft, Dumbbell, Flame, HeartPulse, Mountain, Trophy, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useCatalog } from '@/app/hooks'
import { db, requestPersistence, saveSettings } from '@/db/db'
import { EQUIPMENT_DE } from '@/lib/exercises'
import { ACTIVITY_DE, macroTargets } from '@/lib/tdee'
import type { Activity as Act, Equipment, Experience, Goal, Limitation, Profile } from '@/lib/types'
import { generatePlan } from '@/features/plan/generator'
import { Button, Section, Segmented, Stepper, TextField, Toggle, cx } from '@/ui'

export const GOALS: { value: Goal; label: string; short: string; text: string; icon: LucideIcon; color: string }[] = [
  { value: 'muscle', short: 'Muskeln', label: 'Muskeln aufbauen', text: 'Mehr Muskelmasse, definierter Körper', icon: Dumbbell, color: 'var(--color-ember)' },
  { value: 'fatloss', short: 'Abnehmen', label: 'Fett verlieren', text: 'Abnehmen und dabei Muskeln halten', icon: Flame, color: 'var(--color-sun)' },
  { value: 'strength', short: 'Kraft', label: 'Stärker werden', text: 'Mehr Kraft in den Grundübungen', icon: Trophy, color: 'var(--color-plum)' },
  { value: 'fitness', short: 'Fitness', label: 'Fit und gesund', text: 'Ausgewogen, beweglich, energiegeladen', icon: HeartPulse, color: 'var(--color-sage)' },
  { value: 'endurance', short: 'Ausdauer', label: 'Ausdauer', text: 'Länger durchhalten, mehr Kondition', icon: Bike, color: 'var(--color-sky)' },
]

export const EXPERIENCE: { value: Experience; label: string; text: string }[] = [
  { value: 'beginner', label: 'Einsteiger', text: 'Weniger als 6 Monate regelmässiges Training' },
  { value: 'intermediate', label: 'Fortgeschritten', text: '6 Monate bis 2 Jahre' },
  { value: 'advanced', label: 'Erfahren', text: 'Mehr als 2 Jahre, kenne die Grundübungen' },
]

export const LIMITATIONS: { value: Limitation; label: string }[] = [
  { value: 'knee', label: 'Knie' },
  { value: 'back', label: 'Rücken' },
  { value: 'shoulder', label: 'Schultern' },
  { value: 'wrist', label: 'Handgelenke' },
  { value: 'impact', label: 'Keine Sprünge (Wohnung, Gelenke)' },
]

export const EQUIPMENT_ORDER: Equipment[] = ['dumbbell', 'pullupbar', 'bands', 'kettlebell', 'bench', 'barbell', 'ezbar', 'rope', 'cable', 'machine']

const thisYear = new Date().getFullYear()

export function defaultProfile(): Profile {
  return {
    id: 'me',
    name: '',
    sex: 'male',
    birthYear: thisYear - 25,
    heightCm: 175,
    weightKg: 75,
    goal: 'muscle',
    experience: 'beginner',
    activity: 'light',
    daysPerWeek: 3,
    minutesPerSession: 45,
    equipment: ['bodyweight'],
    limitations: [],
    createdAt: Date.now(),
  }
}

export function ChoiceCard({ active, onClick, icon: Icon, color, title, text }: { active: boolean; onClick: () => void; icon?: LucideIcon; color?: string; title: string; text?: string }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'press flex w-full items-center gap-3.5 rounded-[16px] border-2 bg-[var(--surface)] p-4 text-left transition-colors',
        active ? 'border-[color:var(--accent)]' : 'border-transparent shadow-[var(--shadow-soft)]',
      )}
    >
      {Icon && (
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px]" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}>
          <Icon size={22} strokeWidth={2.2} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold">{title}</span>
        {text && <span className="block text-[14px] text-[color:var(--ink-2)]">{text}</span>}
      </span>
      <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-full transition-colors', active ? 'bg-[var(--accent)] text-white' : 'border-2 border-[color:var(--line)]')}>
        {active && <Check size={15} strokeWidth={3} />}
      </span>
    </button>
  )
}

export function EquipmentList({ value, onChange }: { value: Profile; onChange: (p: Partial<Profile>) => void }) {
  const toggle = (e: Equipment, on: boolean) => {
    const set = new Set(value.equipment)
    if (on) set.add(e)
    else set.delete(e)
    set.add('bodyweight')
    onChange({ equipment: [...set] })
  }
  return (
    <>
      <Section footer="Mit „Fitnessstudio“ sind alle Geräte verfügbar.">
        {EQUIPMENT_ORDER.map((e) => (
          <label key={e} className="flex min-h-[46px] items-center gap-3 border-b border-[color:var(--line)] px-4 last:border-b-0">
            <span className="flex-1 text-[17px]">{e === 'machine' ? 'Fitnessstudio (alle Geräte)' : EQUIPMENT_DE[e]}</span>
            <Toggle checked={value.equipment.includes(e)} onChange={(v) => toggle(e, v)} label={EQUIPMENT_DE[e]} />
          </label>
        ))}
      </Section>
      {value.equipment.includes('dumbbell') && !value.equipment.includes('machine') && (
        <Section title="Schwerste Kurzhantel" footer="Damit schlägt die App kein Gewicht vor, das du nicht hast.">
          <div className="flex items-center justify-between px-4 py-2.5">
            <span>Pro Hantel</span>
            <Stepper value={value.maxDumbbellKg ?? 20} step={1} min={1} max={60} onChange={(v) => onChange({ maxDumbbellKg: v })} format={(v) => `${v} kg`} />
          </div>
        </Section>
      )}
    </>
  )
}

type Step = { key: string; title: string; text?: string; body: ReactNode; valid?: boolean }

export function Onboarding() {
  const catalog = useCatalog()
  const [p, setP] = useState<Profile>(defaultProfile)
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const [busy, setBusy] = useState(false)
  const up = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }))
  const macros = macroTargets(p)

  const finish = async () => {
    if (!catalog) return
    setBusy(true)
    const profile = { ...p, name: p.name.trim(), createdAt: Date.now() }
    const plan = generatePlan(profile, catalog)
    await db.transaction('rw', [db.profile, db.plans, db.settings, db.weights], async () => {
      await db.profile.put(profile)
      await db.plans.put(plan)
      await db.weights.put({ id: crypto.randomUUID(), date: new Date().toISOString().slice(0, 10), kg: profile.weightKg })
    })
    await saveSettings({ kcalTarget: macros.kcal, proteinTarget: macros.protein, carbsTarget: macros.carbs, fatTarget: macros.fat })
    void requestPersistence()
  }

  const steps: Step[] = [
    {
      key: 'welcome',
      title: '',
      body: (
        <div className="flex min-h-[60vh] flex-col justify-end px-6 pb-4">
          <motion.div initial={{ transform: 'translate3d(0px, 0px, 0) scale(0.6) rotate(-8deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} transition={{ type: 'spring', damping: 14 }} className="mb-8">
            <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" className="h-20 w-20 rounded-[22px] shadow-lg" />
          </motion.div>
          <h1 className="title-round text-[44px] font-bold leading-[1.02]">Training, das mit dir wächst.</h1>
          <p className="mt-4 text-[18px] text-[color:var(--ink-2)]">Ein paar Fragen zu dir, dann bekommst du einen Plan, der zu deinem Körper, deinem Ziel und deinem Equipment passt.</p>
        </div>
      ),
    },
    {
      key: 'body',
      title: 'Über dich',
      text: 'Daraus berechnen wir Kalorienbedarf und Trainingsumfang.',
      body: (
        <>
          <Section>
            <TextField label="Name" value={p.name} onChange={(v) => up({ name: v })} placeholder="Optional" />
          </Section>
          <div className="mx-4 mt-4">
            <Segmented value={p.sex} onChange={(v) => up({ sex: v })} options={[{ value: 'male', label: 'Mann' }, { value: 'female', label: 'Frau' }]} />
          </div>
          <Section>
            {(
              [
                ['Jahrgang', p.birthYear, 1, 1930, thisYear - 12, (v: number) => up({ birthYear: v }), (v: number) => `${v}`],
                ['Grösse', p.heightCm, 1, 120, 230, (v: number) => up({ heightCm: v }), (v: number) => `${v} cm`],
                ['Gewicht', p.weightKg, 0.5, 30, 250, (v: number) => up({ weightKg: v }), (v: number) => `${v} kg`],
              ] as const
            ).map(([label, val, step, min, max, set, fmt]) => (
              <div key={label} className="flex min-h-[52px] items-center justify-between border-b border-[color:var(--line)] px-4 last:border-b-0">
                <span>{label}</span>
                <Stepper value={val} step={step} min={min} max={max} onChange={set} format={fmt} />
              </div>
            ))}
          </Section>
        </>
      ),
    },
    {
      key: 'goal',
      title: 'Was ist dein Ziel?',
      text: 'Du kannst das jederzeit ändern.',
      body: (
        <div className="mx-4 mt-4 space-y-2.5">
          {GOALS.map((g) => (
            <ChoiceCard key={g.value} active={p.goal === g.value} onClick={() => up({ goal: g.value })} icon={g.icon} color={g.color} title={g.label} text={g.text} />
          ))}
        </div>
      ),
    },
    {
      key: 'experience',
      title: 'Wie viel trainierst du schon?',
      body: (
        <>
          <div className="mx-4 mt-4 space-y-2.5">
            {EXPERIENCE.map((e) => (
              <ChoiceCard key={e.value} active={p.experience === e.value} onClick={() => up({ experience: e.value })} title={e.label} text={e.text} />
            ))}
          </div>
          <Section title="Alltag ohne Training">
            {(Object.keys(ACTIVITY_DE) as Act[]).map((a) => (
              <button key={a} onClick={() => up({ activity: a })} className="flex min-h-[46px] w-full items-center border-b border-[color:var(--line)] px-4 text-left last:border-b-0 active:bg-[var(--fill)]">
                <span className="flex-1">{ACTIVITY_DE[a]}</span>
                {p.activity === a && <Check size={20} className="text-[color:var(--accent)]" strokeWidth={2.6} />}
              </button>
            ))}
          </Section>
        </>
      ),
    },
    {
      key: 'time',
      title: 'Wie viel Zeit hast du?',
      body: (
        <>
          <Section title="Trainingstage pro Woche">
            <div className="flex gap-2 p-3">
              {[2, 3, 4, 5, 6].map((d) => (
                <button key={d} onClick={() => up({ daysPerWeek: d })} className={cx('press num h-14 flex-1 rounded-[12px] text-[22px] font-semibold', p.daysPerWeek === d ? 'bg-[var(--accent)] text-white' : 'bg-[var(--fill)]')}>
                  {d}
                </button>
              ))}
            </div>
          </Section>
          <Section title="Minuten pro Training">
            <div className="grid grid-cols-5 gap-2 p-3">
              {[30, 45, 60, 75, 90].map((m) => (
                <button key={m} onClick={() => up({ minutesPerSession: m })} className={cx('press num h-14 rounded-[12px] text-[20px] font-semibold', p.minutesPerSession === m ? 'bg-[var(--accent)] text-white' : 'bg-[var(--fill)]')}>
                  {m}
                </button>
              ))}
            </div>
          </Section>
          <p className="mx-8 mt-4 text-[15px] text-[color:var(--ink-2)]">
            {p.daysPerWeek <= 3 ? 'Du bekommst Ganzkörper-Trainings: jede Einheit trainiert alles.' : p.daysPerWeek === 4 ? 'Du bekommst einen Ober-/Unterkörper-Split.' : 'Du bekommst einen Push/Pull/Beine-Split.'}
          </p>
        </>
      ),
    },
    {
      key: 'equipment',
      title: 'Was hast du zur Verfügung?',
      text: 'Ohne Auswahl trainierst du nur mit Körpergewicht.',
      body: <EquipmentList value={p} onChange={up} />,
    },
    {
      key: 'limits',
      title: 'Gibt es Beschwerden?',
      text: 'Übungen, die diese Bereiche stark belasten, lassen wir weg.',
      body: (
        <Section footer="Bei Schmerzen oder Verletzungen sprich bitte mit einer Ärztin oder einem Physiotherapeuten.">
          {LIMITATIONS.map((l) => (
            <label key={l.value} className="flex min-h-[46px] items-center gap-3 border-b border-[color:var(--line)] px-4 last:border-b-0">
              <span className="flex-1 text-[17px]">{l.label}</span>
              <Toggle
                checked={p.limitations.includes(l.value)}
                label={l.label}
                onChange={(on) => up({ limitations: on ? [...p.limitations, l.value] : p.limitations.filter((x) => x !== l.value) })}
              />
            </label>
          ))}
        </Section>
      ),
    },
    {
      key: 'summary',
      title: p.name ? `Bereit, ${p.name.trim()}?` : 'Dein Plan ist bereit',
      body: (
        <>
          <div className="mx-4 mt-4 grid grid-cols-2 gap-2.5">
            {[
              ['Kalorien', `${macros.kcal}`, 'kcal pro Tag', 'var(--color-sage)'],
              ['Protein', `${macros.protein}`, 'Gramm pro Tag', 'var(--color-ember)'],
              ['Training', `${p.daysPerWeek}×`, `pro Woche, je ${p.minutesPerSession} Min.`, 'var(--color-sky)'],
              ['Ziel', GOALS.find((g) => g.value === p.goal)!.short, EXPERIENCE.find((e) => e.value === p.experience)!.label, 'var(--color-plum)'],
            ].map(([k, v, s, c]) => (
              <div key={k} className="rounded-[16px] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]">
                <div className="text-[13px] font-medium" style={{ color: c }}>{k}</div>
                <div className="num mt-1 truncate text-[28px] font-bold leading-tight">{v}</div>
                <div className="text-[13px] text-[color:var(--ink-2)]">{s}</div>
              </div>
            ))}
          </div>
          <p className="mx-6 mt-5 text-[15px] text-[color:var(--ink-2)]">
            Die Grundübungen bleiben über einen Block von mehreren Wochen gleich, damit du Fortschritt siehst. Sobald du alle Wiederholungen schaffst, steigert die App Gewicht oder Schwierigkeit. Nach jedem Block gibt es eine leichtere Erholungswoche.
          </p>
        </>
      ),
    },
  ]

  const step = steps[i]
  const last = i === steps.length - 1
  const go = (d: number) => {
    setDir(d)
    setI((x) => Math.max(0, Math.min(steps.length - 1, x + d)))
  }

  return (
    <div className="fixed inset-0 flex flex-col bg-[var(--bg)]">
      <div className="pt-safe">
        <div className="flex h-12 items-center gap-2 px-3">
          <button onClick={() => go(-1)} aria-label="Zurück" className={cx('press grid h-9 w-9 place-items-center rounded-full text-[color:var(--accent)]', i === 0 && 'invisible')}>
            <ChevronLeft size={26} />
          </button>
          {i > 0 && (
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--fill)]">
              <motion.div className="h-full rounded-full bg-[var(--accent)]" animate={{ width: `${(i / (steps.length - 1)) * 100}%` }} />
            </div>
          )}
          <div className="w-9" />
        </div>
      </div>
      <div className="scroll-area relative flex-1">
        <AnimatePresence mode="popLayout" custom={dir} initial={false}>
          <motion.div
            key={step.key}
            custom={dir}
            initial={{ transform: `translate3d(${dir * 60}px, 0px, 0) scale(1) rotate(0deg)`, opacity: 0 }}
            animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }}
            exit={{ transform: `translate3d(${dir * -60}px, 0px, 0) scale(1) rotate(0deg)`, opacity: 0 }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="pb-8"
          >
            {step.title && (
              <div className="px-6 pt-4">
                <h1 className="title-round text-[30px] font-bold leading-tight">{step.title}</h1>
                {step.text && <p className="mt-1.5 text-[16px] text-[color:var(--ink-2)]">{step.text}</p>}
              </div>
            )}
            {step.body}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="pb-safe px-4 pt-2">
        <Button className="mb-3 w-full" onClick={last ? finish : () => go(1)} disabled={busy || (last && !catalog)} icon={last ? Mountain : undefined}>
          {i === 0 ? 'Los geht’s' : last ? (catalog ? 'Plan erstellen' : 'Übungen laden …') : 'Weiter'}
        </Button>
      </div>
    </div>
  )
}


