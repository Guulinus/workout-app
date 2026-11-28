import { useLiveQuery } from 'dexie-react-hooks'
import { Apple, Barcode, Camera, CalendarRange, ShoppingCart } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useProfile } from '@/app/hooks'
import { db } from '@/db/db'
import { todayKey, uid } from '@/lib/id'
import { Button, Row, Screen, Section, Stepper } from '@/ui'

/** Exponentially smoothed trend, like a 10-day moving average but responsive. */
export function trend(values: number[], alpha = 0.2): number[] {
  const out: number[] = []
  values.forEach((v, i) => out.push(i === 0 ? v : out[i - 1] + alpha * (v - out[i - 1])))
  return out
}

function WeightChart({ points }: { points: { date: string; kg: number }[] }) {
  if (points.length < 2) return <p className="px-4 py-6 text-center text-[15px] text-[color:var(--ink-2)]">Ab zwei Einträgen siehst du hier deinen Verlauf.</p>
  const W = 340, H = 140, P = 10
  const kgs = points.map((p) => p.kg)
  const t = trend(kgs)
  const min = Math.min(...kgs, ...t) - 0.5
  const max = Math.max(...kgs, ...t) + 0.5
  const x = (i: number) => P + (i / (points.length - 1)) * (W - 2 * P)
  const y = (v: number) => H - P - ((v - min) / (max - min)) * (H - 2 * P)
  const line = t.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Gewichtsverlauf von ${kgs[0]} auf ${kgs[kgs.length - 1]} kg`}>
      {kgs.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={2.6} fill="var(--ink-3)" />)}
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ProgressScreen() {
  const profile = useProfile()
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), [])
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  const last = weights?.[weights.length - 1]
  const [kg, setKg] = useState<number | null>(null)
  const value = kg ?? last?.kg ?? profile?.weightKg ?? 75

  const stats = useMemo(() => {
    const done = (sessions ?? []).filter((s) => s.endedAt)
    const sets = done.flatMap((s) => s.exercises.flatMap((e) => e.sets.filter((x) => x.done)))
    return {
      count: done.length,
      volume: Math.round(sets.reduce((a, s) => a + s.reps * (s.weightKg ?? 0), 0)),
      reps: sets.reduce((a, s) => a + (s.seconds ? 0 : s.reps), 0),
      minutes: Math.round(done.reduce((a, s) => a + (s.endedAt! - s.startedAt), 0) / 60000),
    }
  }, [sessions])

  const save = async () => {
    const date = todayKey()
    const existing = await db.weights.where('date').equals(date).first()
    await db.weights.put({ id: existing?.id ?? uid(), date, kg: value })
    if (profile) await db.profile.put({ ...profile, weightKg: value })
    setKg(null)
  }
  const t = weights && weights.length ? trend(weights.map((w) => w.kg)) : []
  const change = weights && weights.length > 1 ? Math.round((t[t.length - 1] - weights[0].kg) * 10) / 10 : 0

  return (
    <Screen title="Fortschritt">
      <div className="mx-4 mt-2 grid grid-cols-2 gap-2.5">
        {[
          [stats.count, 'Trainings'],
          [stats.minutes, 'Minuten'],
          [stats.reps, 'Wiederholungen'],
          [stats.volume >= 10000 ? `${Math.round(stats.volume / 100) / 10}k` : stats.volume, 'kg bewegt'],
        ].map(([v, l]) => (
          <div key={l} className="rounded-[16px] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]">
            <div className="num text-[30px] font-bold leading-none">{v}</div>
            <div className="mt-1 text-[14px] text-[color:var(--ink-2)]">{l}</div>
          </div>
        ))}
      </div>

      <Section title="Körpergewicht" footer="Die Linie zeigt den geglätteten Trend. Tägliche Schwankungen durch Wasser und Essen fallen so weniger ins Gewicht.">
        <div className="flex items-end justify-between px-4 pt-4">
          <div>
            <div className="num text-[34px] font-bold leading-none">{last?.kg ?? '–'} <span className="text-[17px] text-[color:var(--ink-2)]">kg</span></div>
            {change !== 0 && <div className="num mt-1 text-[14px] text-[color:var(--ink-2)]">{change > 0 ? '+' : ''}{change} kg seit Beginn</div>}
          </div>
        </div>
        <div className="px-2 pt-2"><WeightChart points={weights ?? []} /></div>
        <div className="flex items-center justify-between gap-3 border-t border-[color:var(--line)] px-4 py-3">
          <Stepper value={value} step={0.1} min={30} max={250} format={(v) => `${v.toFixed(1)} kg`} onChange={setKg} />
          <Button size="sm" onClick={save}>Heute eintragen</Button>
        </div>
      </Section>
      <p className="mx-6 mt-6 text-center text-[14px] text-[color:var(--ink-3)]">Rekorde, Körpermasse, Fortschrittsfotos und Muskel-Heatmap kommen in einem der nächsten Updates.</p>
    </Screen>
  )
}

const Soon = () => <span className="shrink-0 rounded-full bg-[var(--fill)] px-2.5 py-1 text-[12px] font-semibold text-[color:var(--ink-2)]">Bald</span>

export function NutritionScreen() {
  return (
    <Screen title="Ernährung">
      <p className="px-5 text-[15px] text-[color:var(--ink-2)]">Dieser Bereich kommt mit dem nächsten Update. Geplant sind:</p>
      <Section>
        <Row icon={Barcode} iconColor="var(--color-sage)" title="Barcode scannen" subtitle="Makros, Nutri-Score, Gesundheits-Check" right={<Soon />} />
        <Row icon={Camera} iconColor="var(--color-sky)" title="Essen fotografieren" subtitle="Erkennung direkt auf dem Handy" right={<Soon />} />
        <Row icon={Apple} iconColor="var(--color-ember)" title="Tagebuch und Ziele" subtitle="Kalorien, Makros, Wasser" right={<Soon />} />
        <Row icon={CalendarRange} iconColor="var(--color-plum)" title="Essensplan und Rezepte" right={<Soon />} />
        <Row icon={ShoppingCart} iconColor="var(--color-sun)" title="Einkaufsliste" right={<Soon />} />
      </Section>
    </Screen>
  )
}
