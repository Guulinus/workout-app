// Training reminders as a calendar file (.ics): works on iPhone without push notifications.
// The iPhone calendar then reminds you before every training.

const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const

const pad = (n: number) => String(n).padStart(2, '0')

/** Local "floating" time (no timezone) so it stays at the same clock time all year. */
function localStamp(d: Date): string {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`
}

export interface IcsOptions {
  /** 0 = Monday … 6 = Sunday */
  weekdays: number[]
  hour: number
  minute: number
  durationMin: number
  reminderMin: number
  title?: string
  from?: Date
}

export function buildIcs(o: IcsOptions): string {
  const from = o.from ?? new Date()
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Forge//Training//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const wd of [...o.weekdays].sort()) {
    // first occurrence of this weekday on/after `from`
    const start = new Date(from)
    start.setHours(o.hour, o.minute, 0, 0)
    const delta = (wd - ((start.getDay() + 6) % 7) + 7) % 7
    start.setDate(start.getDate() + delta)
    const end = new Date(start.getTime() + o.durationMin * 60000)
    lines.push(
      'BEGIN:VEVENT',
      `UID:forge-training-${DAYS[wd]}-${start.getTime()}@forge`,
      `DTSTAMP:${localStamp(new Date())}`,
      `DTSTART:${localStamp(start)}`,
      `DTEND:${localStamp(end)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${DAYS[wd]}`,
      `SUMMARY:${o.title ?? 'Training (Forge)'}`,
      'DESCRIPTION:Zeit für dein Training. Öffne Forge und starte das nächste Workout.',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Training',
      `TRIGGER:-PT${o.reminderMin}M`,
      'END:VALARM',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}

export async function shareIcs(ics: string) {
  const file = new File([ics], 'forge-training.ics', { type: 'text/calendar' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Trainingstermine' })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = 'forge-training.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
