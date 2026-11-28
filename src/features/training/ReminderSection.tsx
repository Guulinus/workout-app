import { CalendarPlus } from 'lucide-react'
import { useState } from 'react'
import { useProfile } from '@/app/hooks'
import { Button, Chip, Section, Stepper } from '@/ui'
import { buildIcs, shareIcs } from './calendar'

const LABELS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
/** Spread n training days over the week with rest days in between. */
const DEFAULT_DAYS: Record<number, number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] }

export function ReminderSection() {
  const profile = useProfile()
  const [days, setDays] = useState<number[]>(() => DEFAULT_DAYS[profile?.daysPerWeek ?? 3] ?? [0, 2, 4])
  const [time, setTime] = useState(18 * 60)
  const [done, setDone] = useState(false)
  return (
    <Section title="Erinnerungen" footer="Erstellt wiederkehrende Termine mit Erinnerung 30 Minuten vorher. Tippe danach auf „Alle hinzufügen“ im Kalender. So erinnert dich dein iPhone auch ohne App-Benachrichtigungen.">
      <div className="flex flex-wrap gap-1.5 p-3">
        {LABELS.map((l, i) => (
          <Chip key={l} active={days.includes(i)} onClick={() => setDays(days.includes(i) ? days.filter((d) => d !== i) : [...days, i])}>{l}</Chip>
        ))}
      </div>
      <div className="flex min-h-[52px] items-center justify-between border-t border-[color:var(--line)] px-4">
        <span>Uhrzeit</span>
        <Stepper value={time} step={15} min={5 * 60} max={22 * 60} format={(v) => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`} onChange={setTime} />
      </div>
      <div className="border-t border-[color:var(--line)] p-3">
        <Button
          className="w-full"
          variant="tinted"
          icon={CalendarPlus}
          disabled={!days.length}
          onClick={async () => {
            await shareIcs(buildIcs({ weekdays: days, hour: Math.floor(time / 60), minute: time % 60, durationMin: profile?.minutesPerSession ?? 45, reminderMin: 30 }))
            setDone(true)
          }}
        >
          {done ? 'Nochmals exportieren' : 'In den Kalender eintragen'}
        </Button>
      </div>
    </Section>
  )
}
