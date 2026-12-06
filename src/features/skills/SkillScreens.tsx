import { AnimatePresence, motion } from 'motion/react'
import { Armchair, ArrowDownToLine, Bird, Check, ChevronRight, ChevronsUp, Clock, Feather, Flag, Footprints, Hand, Lock, MoveHorizontal, PersonStanding, Play, Trophy, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useCatalog, useSessions, useSettings } from '@/app/hooks'
import { goTo, useNav } from '@/app/nav'
import { db, saveSettings } from '@/db/db'
import { SKILLS, type Skill } from '@/data/skills'
import { ExerciseImage } from '@/features/exercises/ExerciseImage'
import { Celebration, type CelebrationData } from '@/features/progress/Celebration'
import { startOfWeek } from '@/features/today/TodayScreen'
import { haptic } from '@/lib/haptics'
import { todayKey } from '@/lib/id'
import type { Settings } from '@/lib/types'
import { Button, Screen, Section, Sheet, Stepper, cx } from '@/ui'
import { toast } from '@/ui/feedback'
import { advance, dose, estimateWeeks, practiceCount, reachedInTraining, skillById, stageView, testLabel, testTarget, type SkillProgress } from './skillLogic'

export const SKILL_ICON: Record<Skill['icon'], LucideIcon> = {
  handstand: PersonStanding,
  pullup: ChevronsUp,
  muscleup: ArrowDownToLine,
  pistol: Footprints,
  lsit: Armchair,
  crow: Bird,
  lever: MoveHorizontal,
  pushup: Hand,
  planche: Feather,
  hspu: ArrowDownToLine,
}
const LEVEL_COLOR: Record<Skill['level'], string> = { Einsteiger: 'var(--color-sage)', Fortgeschritten: 'var(--color-sky)', Profi: 'var(--color-plum)' }

export function SkillIcon({ skill, size = 44, done }: { skill: Skill; size?: number; done?: boolean }) {
  const Icon = SKILL_ICON[skill.icon]
  const color = done ? 'var(--color-sun)' : LEVEL_COLOR[skill.level]
  return (
    <span className="grid shrink-0 place-items-center rounded-[14px]" style={{ width: size, height: size, background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}>
      {done ? <Trophy size={size * 0.48} /> : <Icon size={size * 0.5} className={skill.icon === 'handstand' || skill.icon === 'hspu' ? 'rotate-180' : ''} />}
    </span>
  )
}

/** All started skills with their live state; passes stages reached in normal training. */
export function useSkills() {
  const s = useSettings()
  const sessions = useSessions()
  const list = s.skills ?? []
  const reached = useMemo(() => {
    if (!sessions) return ''
    return list
      .filter((p) => !p.done)
      .filter((p) => {
        const sk = skillById(p.id)
        return sk && reachedInTraining(sk, p, sessions)
      })
      .map((p) => p.id)
      .join()
  }, [list, sessions])
  useEffect(() => {
    if (!reached) return
    void (async () => {
      const cur = (await db.settings.get('app')) as Settings | undefined
      const all = cur?.skills ?? []
      const next = all.map((p) => {
        const sk = skillById(p.id)
        return sk && reached.split(',').includes(p.id) && sessions && reachedInTraining(sk, p, sessions) ? advance(sk, p) : p
      })
      await saveSettings({ skills: next })
      for (const id of reached.split(',')) {
        const sk = skillById(id)
        if (sk) toast(`${sk.name}: Test geschafft, nächste Stufe freigeschaltet`)
      }
      haptic('heavy')
    })()
  }, [reached, sessions])
  return { progress: list, sessions: sessions ?? [] }
}

async function saveProgress(p: SkillProgress) {
  const cur = (await db.settings.get('app')) as Settings | undefined
  const others = (cur?.skills ?? []).filter((x) => x.id !== p.id)
  await saveSettings({ skills: [...others, p] })
}

// ---------------------------------------------------------------------------
export function SkillsScreen() {
  const push = useNav((s) => s.push)
  const { progress } = useSkills()
  const active = SKILLS.filter((s) => progress.some((p) => p.id === s.id && !p.done))
  const mastered = SKILLS.filter((s) => progress.some((p) => p.id === s.id && p.done))
  const rest = SKILLS.filter((s) => !progress.some((p) => p.id === s.id))
  const row = (s: Skill) => {
    const p = progress.find((x) => x.id === s.id)
    return (
      <button key={s.id} onClick={() => push({ name: 'skill', id: s.id })} className="press flex w-full items-center gap-3 border-b border-[color:var(--line)] px-4 py-3 text-left last:border-b-0">
        <SkillIcon skill={s} done={!!p?.done} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2"><span className="text-[17px] font-semibold">{s.name}</span>{!p && <span className="text-[12px] font-semibold" style={{ color: LEVEL_COLOR[s.level] }}>{s.level}</span>}</span>
          <span className="block text-[14px] leading-snug text-[color:var(--ink-2)]">{p && !p.done ? `Stufe ${p.stage + 1} von ${s.stages.length}: ${s.stages[p.stage].name}` : s.tagline}</span>
          {p && !p.done && (
            <span className="mt-1.5 flex gap-1">
              {s.stages.map((_, i) => <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < p.stage ? 'var(--color-sage)' : i === p.stage ? 'var(--accent)' : 'var(--fill)' }} />)}
            </span>
          )}
        </span>
        <ChevronRight size={18} className="shrink-0 text-[color:var(--ink-3)]" />
      </button>
    )
  }
  return (
    <Screen title="Skills" back>
      <p className="px-5 text-[15px] text-[color:var(--ink-2)]">Lerne einen Calisthenics-Skill Schritt für Schritt. Jede Stufe hat eine kurze Übungsroutine und einen Test. Wer den Test schafft, kommt eine Stufe weiter.</p>
      {active.length > 0 && <Section title="Am Lernen">{active.map(row)}</Section>}
      <Section title={active.length ? 'Weitere Skills' : 'Skill wählen'}>{rest.map(row)}</Section>
      {mastered.length > 0 && <Section title="Gemeistert">{mastered.map(row)}</Section>}
    </Screen>
  )
}

// ---------------------------------------------------------------------------
export function SkillScreen({ id }: { id: string }) {
  const skill = skillById(id)!
  const catalog = useCatalog()
  const openWorkout = useNav((s) => s.openWorkout)
  const { progress, sessions } = useSkills()
  const p = progress.find((x) => x.id === id)
  const [testOpen, setTestOpen] = useState(false)
  const [celebrate, setCelebrate] = useState<CelebrationData | null>(null)
  const [peek, setPeek] = useState<number | null>(null)
  const before = skill.after ? progress.find((x) => x.id === skill.after!.skill) : undefined
  const needsPrereq = skill.after && (!before || (before.stage < skill.after.stage && !before.done))
  const view = p ? stageView(skill, p, sessions) : undefined
  const weekFrom = startOfWeek().getTime()
  const thisWeek = practiceCount(skill, sessions, weekFrom)
  const practicedToday = practiceCount(skill, sessions, new Date(`${todayKey()}T00:00:00`).getTime()) > 0
  const [wMin, wMax] = estimateWeeks(skill)

  const start = async () => {
    const t = todayKey()
    await saveProgress({ id, stage: 0, start: t, stageStart: t })
    haptic('medium')
    toast(`${skill.name} gestartet`)
  }

  const shownStage = peek ?? p?.stage ?? 0
  const st = skill.stages[Math.min(shownStage, skill.stages.length - 1)]

  return (
    <Screen title={skill.name} back="Skills">
      <div className="mx-4 flex items-center gap-4">
        <SkillIcon skill={skill} size={64} done={!!p?.done} />
        <div className="min-w-0">
          <p className="text-[15px] text-[color:var(--ink-2)]">{skill.tagline}</p>
          <p className="mt-1 flex flex-wrap gap-x-3 text-[13px] text-[color:var(--ink-3)]">
            <span>{skill.perWeek}× pro Woche</span>
            <span className="flex items-center gap-1"><Clock size={13} />{skill.minutes} Min.</span>
            <span>ca. {wMin}–{wMax} Wochen</span>
          </p>
          <p className="text-[13px] text-[color:var(--ink-3)]">Du brauchst: {skill.equipment}</p>
        </div>
      </div>

      {needsPrereq && !p && (
        <div className="mx-4 mt-4 rounded-[14px] bg-[color-mix(in_srgb,var(--color-sun)_14%,transparent)] px-4 py-3 text-[14px]">{skill.after!.text} Du kannst trotzdem starten, der Test in Stufe 1 zeigt, ob du bereit bist.</div>
      )}

      {/* the path */}
      <Section title="Lernpfad" footer={p ? 'Tippe auf eine Stufe, um ihre Übungen anzusehen.' : undefined}>
        <div className="px-4 py-3">
          {skill.stages.map((s, i) => {
            const state = !p ? 'open' : p.done || i < p.stage ? 'done' : i === p.stage ? 'current' : 'locked'
            return (
              <button key={i} onClick={() => setPeek(peek === i ? null : i)} className="flex w-full gap-3 text-left">
                <span className="flex flex-col items-center">
                  <span className={cx('grid h-8 w-8 place-items-center rounded-full text-[14px] font-bold', state === 'done' ? 'bg-[var(--color-sage)] text-white' : state === 'current' ? 'bg-[var(--accent)] text-white' : 'bg-[var(--fill)] text-[color:var(--ink-3)]')}>
                    {state === 'done' ? <Check size={16} strokeWidth={3} /> : state === 'locked' ? <Lock size={14} /> : i + 1}
                  </span>
                  {i < skill.stages.length - 1 && <span className={cx('my-1 w-0.5 flex-1', state === 'done' ? 'bg-[var(--color-sage)]' : 'bg-[var(--fill)]')} style={{ minHeight: 18 }} />}
                </span>
                <span className={cx('min-w-0 flex-1 pb-3', shownStage === i && p && 'font-semibold')}>
                  <span className={cx('block text-[16px]', state === 'locked' && 'text-[color:var(--ink-3)]')}>{s.name}</span>
                  <span className="block text-[13px] text-[color:var(--ink-3)]">Test: {testLabel(s.test, catalog?.get(s.test.ex))}</span>
                </span>
              </button>
            )
          })}
        </div>
      </Section>

      {!p && (
        <div className="mx-4 mt-4">
          <Button className="w-full" icon={Flag} onClick={start}>Skill lernen</Button>
        </div>
      )}

      {p?.done && (
        <div className="mx-4 mt-4 rounded-[18px] bg-[color-mix(in_srgb,var(--color-sun)_14%,transparent)] p-4 text-center">
          <Trophy className="mx-auto text-[color:var(--color-sun)]" size={32} />
          <div className="mt-1 text-[18px] font-bold">Gemeistert</div>
          <p className="text-[14px] text-[color:var(--ink-2)]">Halte den Skill mit 1–2 Einheiten pro Woche. Du kannst die letzte Stufe weiter üben.</p>
        </div>
      )}

      {p && (
        <AnimatePresence mode="wait">
          <motion.div key={shownStage} initial={{ transform: 'translate3d(0px, 8px, 0) scale(1) rotate(0deg)', opacity: 0 }} animate={{ transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <Section title={shownStage === p.stage && !p.done ? `Heute: Stufe ${shownStage + 1}` : `Stufe ${shownStage + 1}: ${st.name}`} footer={st.focus}>
              {st.drills.map((dr, i) => {
                const ex = catalog?.get(dr.ex)
                const a = dose(dr, shownStage === p.stage ? view?.weeks ?? 0 : 0, shownStage === p.stage ? view?.lastRatio : undefined)
                return (
                  <div key={i} className="flex items-center gap-3 border-b border-[color:var(--line)] px-4 py-2.5 last:border-b-0">
                    {ex && <ExerciseImage ex={ex} className="h-11 w-11" rounded="rounded-[10px]" />}
                    <span className="min-w-0 flex-1 truncate text-[16px]">{ex?.title ?? dr.ex}</span>
                    <span className="num shrink-0 text-[15px] font-semibold text-[color:var(--accent)]">{dr.sets} × {a.seconds ? `${a.seconds} s` : a.reps}{dr.side ? ' /Seite' : ''}</span>
                  </div>
                )
              })}
            </Section>
          </motion.div>
        </AnimatePresence>
      )}

      {p && !p.done && view && (
        <>
          <div className="mx-4 mt-4 flex gap-2">
            <Button className="flex-1" icon={Play} onClick={() => openWorkout({ skill: id })}>{practicedToday ? 'Nochmal üben' : 'Jetzt üben'}</Button>
            <Button variant="tinted" className="flex-1" onClick={() => setTestOpen(true)}>Test ablegen</Button>
          </div>
          <p className="mx-6 mt-2 text-center text-[13px] text-[color:var(--ink-3)]">
            Diese Woche {thisWeek} von {skill.perWeek} Einheiten.{view.weeks > 0 ? ` Seit ${view.weeks} ${view.weeks === 1 ? 'Woche' : 'Wochen'} auf dieser Stufe, die Mengen steigen mit.` : ''}
          </p>
          <Section title="Test für die nächste Stufe" footer="Der Test zählt auch automatisch, wenn du ihn in einem normalen Training schaffst.">
            <div className="px-4 py-3">
              <div className="text-[16px] font-semibold">{testLabel(st.test, catalog?.get(st.test.ex))}</div>
              <div className="relative mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--fill)]">
                <motion.div className="h-full rounded-full bg-[var(--accent)]" initial={{ width: 0 }} animate={{ width: `${Math.min(100, (view.best / view.target) * 100)}%` }} />
              </div>
              <div className="num mt-1 text-[13px] text-[color:var(--ink-2)]">Bestes Ergebnis: {view.best} von {view.target}{st.test.seconds ? ' s' : ''}</div>
            </div>
          </Section>
          <TestSheet
            open={testOpen}
            onClose={() => setTestOpen(false)}
            skill={skill}
            p={p}
            onPassed={(next) => {
              const mastered = !!next.done
              setCelebrate({
                kind: 'skill',
                title: mastered ? skill.name : skill.stages[next.stage].name,
                subtitle: mastered ? 'Skill gemeistert!' : `Stufe ${next.stage + 1} von ${skill.stages.length} freigeschaltet`,
                level: mastered ? undefined : next.stage + 1,
                color: mastered ? 'var(--color-sun)' : 'var(--accent)',
              })
            }}
          />
        </>
      )}
      <Celebration data={celebrate} onClose={() => setCelebrate(null)} />
    </Screen>
  )
}

function TestSheet({ open, onClose, skill, p, onPassed }: { open: boolean; onClose: () => void; skill: Skill; p: SkillProgress; onPassed: (next: SkillProgress) => void }) {
  const catalog = useCatalog()
  const st = skill.stages[p.stage]
  const target = testTarget(st.test)
  const [value, setValue] = useState(target)
  useEffect(() => setValue(target), [target, open])
  const save = async () => {
    const attempt = { stage: p.stage, date: todayKey(), value }
    const withTry = { ...p, attempts: [...(p.attempts ?? []), attempt].slice(-30) }
    if (value >= target) {
      const next = advance(skill, withTry)
      await saveProgress(next)
      onClose()
      onPassed(next)
    } else {
      await saveProgress(withTry)
      onClose()
      const ratio = value / target
      toast(ratio >= 0.8 ? 'Fast geschafft! Noch ein paar Einheiten.' : ratio < 0.5 ? 'Noch ein Stück. Die Übungen werden etwas leichter, damit du sauber trainierst.' : 'Gut, weiter üben und bald nochmal testen.')
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Test ablegen">
      <p className="px-2 text-center text-[15px] text-[color:var(--ink-2)]">Gut aufwärmen, dann einmal mit voller Konzentration. Ziel: {testLabel(st.test, catalog?.get(st.test.ex))}.</p>
      <div className="mt-4 flex items-center justify-between rounded-[14px] bg-[var(--surface)] px-4 py-3">
        <span className="text-[16px]">{st.test.seconds ? 'Geschafft (Sekunden)' : st.test.side ? 'Wiederholungen (schwächere Seite)' : 'Wiederholungen'}</span>
        <Stepper value={value} step={st.test.seconds ? 1 : 1} min={0} max={target * 4} format={(v) => `${v}`} onChange={setValue} />
      </div>
      <Button className="mt-4 w-full" onClick={save}>{value >= target ? 'Bestanden, weiter' : 'Ergebnis speichern'}</Button>
    </Sheet>
  )
}

/** Today card: the skill to practise today. */
export function SkillToday() {
  const { progress, sessions } = useSkills()
  const weekFrom = startOfWeek().getTime()
  const active = progress.filter((p) => !p.done).map((p) => ({ p, s: skillById(p.id)! })).filter((x) => x.s)
  const today = new Date(`${todayKey()}T00:00:00`).getTime()
  const due = active.find((x) => practiceCount(x.s, sessions, weekFrom) < x.s.perWeek && practiceCount(x.s, sessions, today) === 0)
  const show = due ?? active[0]
  const openWorkout = useNav((s) => s.openWorkout)
  return (
    <section className="mx-4 mt-4 overflow-hidden rounded-[22px] bg-[var(--surface)] shadow-[var(--shadow-soft)]">
      {show ? (
        <div className="flex items-center gap-3 p-4">
          <button onClick={() => goTo('training', { name: 'skill', id: show.s.id })} className="press flex min-w-0 flex-1 items-center gap-3 text-left">
            <SkillIcon skill={show.s} />
            <span className="min-w-0">
              <span className="block text-[13px] font-medium text-[color:var(--ink-2)]">{due ? 'Skill heute' : 'Diese Woche erledigt'}</span>
              <span className="block truncate text-[17px] font-semibold">{show.s.name}: {show.s.stages[show.p.stage].name}</span>
              <span className="block text-[13px] text-[color:var(--ink-3)]">Stufe {show.p.stage + 1} von {show.s.stages.length}, {show.s.minutes} Min.</span>
            </span>
          </button>
          {due && (
            <button aria-label="Jetzt üben" onClick={() => openWorkout({ skill: show.s.id })} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-white"><Play size={20} className="translate-x-[1px]" /></button>
          )}
        </div>
      ) : (
        <button onClick={() => goTo('training', { name: 'skills' })} className="press flex w-full items-center gap-3 p-4 text-left">
          <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-[color:var(--accent)]"><PersonStanding size={22} className="rotate-180" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-semibold">Einen Skill lernen</span>
            <span className="block text-[14px] text-[color:var(--ink-2)]">Handstand, Klimmzug, Muscle-up und mehr</span>
          </span>
          <ChevronRight size={18} className="text-[color:var(--ink-3)]" />
        </button>
      )}
    </section>
  )
}
