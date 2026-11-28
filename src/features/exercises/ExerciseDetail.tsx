import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, ArrowDown, ArrowUp, Camera, PlayCircle } from 'lucide-react'
import { useCatalog } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { db } from '@/db/db'
import { EQUIPMENT_DE, MUSCLE_DE, PATTERN_DE, youtubeUrl } from '@/lib/exercises'
import { oneRepMax } from '@/features/plan/progression'
import { Row, Screen, Section } from '@/ui'
import { ExerciseImage } from './ExerciseImage'

export function ExerciseDetail({ id }: { id: string }) {
  const catalog = useCatalog()
  const push = useNav((s) => s.push)
  const ex = catalog?.get(id)
  const history = useLiveQuery(async () => {
    const sessions = await db.sessions.orderBy('startedAt').reverse().toArray()
    return sessions
      .map((s) => ({ date: s.startedAt, sets: s.exercises.find((e) => e.exerciseId === id)?.sets.filter((x) => x.done) ?? [] }))
      .filter((x) => x.sets.length > 0)
      .slice(0, 8)
  }, [id])

  if (!ex) return <Screen title="Übung" back>{null}</Screen>
  const steps = ex.stepsDe ?? ex.steps
  const best = history?.flatMap((h) => h.sets).reduce((m, s) => Math.max(m, s.weightKg ? oneRepMax(s.weightKg, s.reps) : 0), 0)
  const easier = ex.easier ? catalog?.get(ex.easier) : undefined
  const harder = ex.harder ? catalog?.get(ex.harder) : undefined

  return (
    <Screen title={ex.title} back>
      <div className="mx-4 mt-1">
        <ExerciseImage ex={ex} animate className="aspect-[3/2] w-full" rounded="rounded-[20px]" />
      </div>
      <div className="mx-5 mt-4 flex flex-wrap gap-1.5">
        {ex.primary.map((m) => (
          <span key={m} className="rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] px-3 py-1 text-[14px] font-medium text-[color:var(--accent)]">{MUSCLE_DE[m] ?? m}</span>
        ))}
        {ex.secondary.map((m) => (
          <span key={m} className="rounded-full bg-[var(--fill)] px-3 py-1 text-[14px] text-[color:var(--ink-2)]">{MUSCLE_DE[m] ?? m}</span>
        ))}
      </div>

      <Section>
        <Row title="Equipment" value={ex.requires.length ? ex.requires.map((r) => EQUIPMENT_DE[r]).join(', ') : 'Keins'} />
        {ex.pattern && <Row title="Bewegung" value={PATTERN_DE[ex.pattern]} />}
        <Row title="Niveau" value={{ beginner: 'Einsteiger', intermediate: 'Fortgeschritten', expert: 'Profi' }[ex.level]} />
        {best ? <Row title="Geschätztes 1RM" value={`${best} kg`} /> : null}
      </Section>

      <div className="mx-4 mt-6 flex gap-3 rounded-[16px] bg-[color-mix(in_srgb,var(--color-sky)_12%,transparent)] p-4">
        <Camera size={22} className="mt-0.5 shrink-0 text-[color:var(--color-sky)]" />
        <p className="text-[15px] leading-snug">
          <span className="font-semibold">{ex.camera ? 'Kamera-Zähler mit Formcheck. ' : 'Kamera-Zähler. '}</span>
          {ex.camera === 'pushup' ? 'Handy unter die Brust oder seitlich hinstellen.' : ex.load === 'time' ? 'Misst die Zeit nur in korrekter Position.' : 'Handy so hinstellen, dass du ganz zu sehen bist.'} Im Training auf „Mit Kamera zählen“ tippen.
        </p>
      </div>

      {(easier || harder) && (
        <Section title="Progression">
          {easier && <Row icon={ArrowDown} iconColor="var(--color-sage)" title={easier.title} subtitle="Leichter" chevron onClick={() => push({ name: 'exercise', id: easier.id })} />}
          {harder && <Row icon={ArrowUp} iconColor="var(--color-ember)" title={harder.title} subtitle="Schwerer" chevron onClick={() => push({ name: 'exercise', id: harder.id })} />}
        </Section>
      )}

      {steps.length > 0 && (
        <Section title="Ausführung" footer={!ex.stepsDe ? 'Anleitung aus der englischen Übungsdatenbank.' : undefined}>
          <ol className="space-y-3 px-4 py-3.5">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--fill)] text-[13px] font-bold">{i + 1}</span>
                <span className="text-[16px] leading-snug">{s}</span>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {ex.mistakesDe && (
        <Section title="Darauf achten">
          <ul className="space-y-2.5 px-4 py-3.5">
            {ex.mistakesDe.map((m) => (
              <li key={m} className="flex gap-3 text-[16px]">
                <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[color:var(--color-sun)]" />
                {m}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section>
        <Row icon={PlayCircle} iconColor="#ff3b30" title="Video-Anleitung auf YouTube" chevron onClick={() => window.open(youtubeUrl(ex), '_blank')} />
      </Section>

      {history && history.length > 0 && (
        <Section title="Deine letzten Trainings">
          {history.map((h) => (
            <Row
              key={h.date}
              title={new Date(h.date).toLocaleDateString('de-CH', { weekday: 'short', day: 'numeric', month: 'short' })}
              value={<span className="num">{h.sets.map((s) => (s.seconds ? `${s.seconds}s` : s.weightKg ? `${s.reps}×${s.weightKg}` : s.reps)).join('  ')}</span>}
            />
          ))}
        </Section>
      )}
    </Screen>
  )
}
