import { Bell, BellOff, Dumbbell, Flame, Hourglass, Send, Timer, TrendingDown, Utensils, CalendarCheck, Droplet } from 'lucide-react'
import { useState } from 'react'
import { useProfile, useSetting } from '@/app/hooks'
import { disablePush, enablePush, pushSupport, syncPush, testPush } from '@/app/notify'
import { defaultPrefs } from '@/app/schedule'
import { saveSettings } from '@/db/db'
import { haptic } from '@/lib/haptics'
import type { NotifyPrefs } from '@/lib/types'
import { Button, Chip, Row, Screen, Section, Stepper, Toggle } from '@/ui'
import { toast } from '@/ui/feedback'

const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const clock = (v: number) => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`

export function NotifyScreen() {
  const profile = useProfile()
  const saved = useSetting((s) => s.notify)
  const prefs: NotifyPrefs = saved ?? defaultPrefs(profile?.daysPerWeek)
  const [busy, setBusy] = useState(false)
  const support = pushSupport()
  const granted = typeof Notification !== 'undefined' && Notification.permission === 'granted'
  const on = prefs.on && granted
  const set = async (patch: Partial<NotifyPrefs>) => {
    await saveSettings({ notify: { ...prefs, ...patch } })
    void syncPush()
  }

  const turnOn = async () => {
    setBusy(true)
    const r = await enablePush()
    setBusy(false)
    if (r === 'ok') {
      haptic('medium')
      toast('Benachrichtigungen sind an. Gleich kommt eine Test-Nachricht.')
    } else if (r === 'denied') toast('Nicht erlaubt. Du kannst es in den iPhone-Einstellungen unter Mitteilungen → Forge erlauben.', 'error')
    else toast('Das hat nicht geklappt. Prüfe die Internetverbindung und versuche es nochmals.', 'error')
  }

  return (
    <Screen title="Benachrichtigungen" back="Einstellungen">
      {support === 'install' && (
        <Section footer="Apple erlaubt Benachrichtigungen nur für Apps auf dem Home-Bildschirm.">
          <p className="px-4 py-3 text-[15px]">Öffne Forge über das Symbol auf dem Home-Bildschirm. In Safari: Teilen → «Zum Home-Bildschirm».</p>
        </Section>
      )}
      {support === 'noserver' && (
        <Section footer="Der kleine Server, der die Erinnerungen pünktlich verschickt, ist noch nicht eingerichtet.">
          <p className="px-4 py-3 text-[15px]">Bald verfügbar.</p>
        </Section>
      )}
      {support === 'unsupported' && (
        <Section><p className="px-4 py-3 text-[15px]">Dieses Gerät oder dieser Browser unterstützt keine Benachrichtigungen.</p></Section>
      )}

      {support === 'ok' && (
        <>
          <div className="mx-4 mt-2 flex flex-col items-center rounded-[22px] bg-[var(--surface)] px-5 py-6 text-center shadow-[var(--shadow-soft)]">
            <span className="grid h-14 w-14 place-items-center rounded-[18px]" style={{ background: on ? 'color-mix(in srgb, var(--accent) 16%, transparent)' : 'var(--fill)', color: on ? 'var(--accent)' : 'var(--ink-3)' }}>
              {on ? <Bell size={28} /> : <BellOff size={28} />}
            </span>
            <div className="mt-3 text-[19px] font-semibold">{on ? 'Erinnerungen sind an' : 'Erinnerungen aus'}</div>
            <p className="mt-1 text-[14px] text-[color:var(--ink-2)]">{on ? 'Forge erinnert dich an Training, Serie, Ränge und Essen, nur wenn es passt.' : 'Training, Serie in Gefahr, Rang sinkt bald, Pause vorbei: Forge sagt dir rechtzeitig Bescheid.'}</p>
            {on ? (
              <div className="mt-4 flex w-full gap-2">
                <Button className="flex-1" size="md" variant="tinted" icon={Send} onClick={async () => { try { await testPush(); toast('Test geschickt') } catch { toast('Test hat nicht geklappt', 'error') } }}>Test</Button>
                <Button className="flex-1" size="md" variant="plain" onClick={async () => { await disablePush(); toast('Benachrichtigungen aus') }}>Ausschalten</Button>
              </div>
            ) : (
              <Button className="mt-4 w-full" icon={Bell} disabled={busy} onClick={turnOn}>{busy ? 'Einen Moment …' : 'Einschalten'}</Button>
            )}
          </div>

          {on && (
            <>
              <Section title="Training">
                <Row icon={Dumbbell} iconColor="var(--accent)" title="Trainingserinnerung" subtitle="Mit deinem nächsten Plantag" right={<Toggle label="Trainingserinnerung" checked={prefs.training} onChange={(v) => set({ training: v })} />} />
                {prefs.training && (
                  <>
                    <div className="flex flex-wrap gap-1.5 px-4 py-3">
                      {DAYS.map((l, i) => (
                        <Chip key={l} active={prefs.days.includes(i)} onClick={() => set({ days: prefs.days.includes(i) ? prefs.days.filter((d) => d !== i) : [...prefs.days, i].sort() })}>{l}</Chip>
                      ))}
                    </div>
                    <div className="flex min-h-[48px] items-center justify-between border-t border-[color:var(--line)] px-4">
                      <span>Uhrzeit</span>
                      <Stepper value={prefs.time} step={15} min={5 * 60} max={22 * 60} format={clock} onChange={(v) => set({ time: v })} />
                    </div>
                  </>
                )}
                <Row icon={Timer} iconColor="var(--color-sky)" title="Pause vorbei" subtitle="Auch wenn das iPhone gesperrt ist" right={<Toggle label="Pause vorbei" checked={prefs.rest} onChange={(v) => set({ rest: v })} />} />
                <Row icon={Flame} iconColor="var(--color-ember)" title="Serie in Gefahr" subtitle="Samstags, wenn Trainings fehlen" right={<Toggle label="Serie in Gefahr" checked={prefs.streak} onChange={(v) => set({ streak: v })} />} />
                <Row icon={TrendingDown} iconColor="var(--color-danger)" title="Rang sinkt bald" subtitle="Zwei Tage vorher" right={<Toggle label="Rang sinkt bald" checked={prefs.ranks} onChange={(v) => set({ ranks: v })} />} />
                <Row icon={CalendarCheck} iconColor="var(--color-plum)" title="Wochenrückblick" subtitle="Sonntag, 19:00" right={<Toggle label="Wochenrückblick" checked={prefs.weekly} onChange={(v) => set({ weekly: v })} />} />
              </Section>
              <Section title="Ernährung" footer="Die Essens-Erinnerung kommt nur, wenn du das Tagebuch benutzt und an dem Tag noch nichts eingetragen hast.">
                <Row icon={Utensils} iconColor="var(--color-sage)" title="Essen eintragen" right={<Toggle label="Essen eintragen" checked={prefs.food} onChange={(v) => set({ food: v })} />} />
                {prefs.food && (
                  <div className="flex min-h-[48px] items-center justify-between px-4">
                    <span>Uhrzeit</span>
                    <Stepper value={prefs.foodTime} step={30} min={11 * 60} max={22 * 60} format={clock} onChange={(v) => set({ foodTime: v })} />
                  </div>
                )}
                <Row icon={Droplet} iconColor="var(--color-sky)" title="Wasser trinken" subtitle="Drei Mal am Tag" right={<Toggle label="Wasser trinken" checked={prefs.water} onChange={(v) => set({ water: v })} />} />
              </Section>
              <p className="mx-8 mt-3 flex items-start gap-1.5 text-[12px] text-[color:var(--ink-3)]">
                <Hourglass size={13} className="mt-0.5 shrink-0" />
                Deine Trainingsdaten bleiben auf dem iPhone. Der Server bekommt nur die Liste der nächsten Erinnerungen und verschickt sie pünktlich.
              </p>
            </>
          )}
        </>
      )}
    </Screen>
  )
}
