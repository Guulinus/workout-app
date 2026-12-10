import { ArrowDown, ArrowUp, Bell, CheckCircle2, Database, Info, Loader2, RefreshCw, Target } from 'lucide-react'
import { useState } from 'react'
import { checkForUpdate, type UpdateResult } from '@/app/update'
import { useSettings } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { saveSettings } from '@/db/db'
import { formatDuration } from '@/lib/device'
import type { ThemeMode, TodayCard } from '@/lib/types'
import { Row, Screen, Section, Segmented, Stepper, Toggle, cx } from '@/ui'

export const ACCENTS = ['#FF6A3D', '#FF3D6E', '#FF9F0A', '#FFD60A', '#30D158', '#4FB286', '#2FB5A8', '#64D2FF', '#4D9DE0', '#5E5CE6', '#9B6BD6', '#8E8E93']

export const TODAY_CARDS: { id: TodayCard; label: string }[] = [
  { id: 'rank', label: 'Rang' },
  { id: 'next', label: 'Nächstes Training' },
  { id: 'rings', label: 'Wochenringe' },
  { id: 'nutrition', label: 'Ernährung heute' },
  { id: 'badges', label: 'Nächstes Abzeichen' },
  { id: 'challenge', label: 'Herausforderung' },
  { id: 'skill', label: 'Skill heute' },
  { id: 'habits', label: 'Gewohnheiten' },
  { id: 'readiness', label: 'Wie fühlst du dich?' },
]
export const DEFAULT_TODAY: TodayCard[] = ['next', 'nutrition', 'habits', 'skill', 'rank', 'rings', 'challenge']

const UPDATE_TEXT: Record<UpdateState, string> = {
  idle: 'Lädt die neueste Version und startet die App neu',
  checking: 'Suche nach Updates …',
  latest: 'Du hast die neueste Version',
  updating: 'Update wird installiert, die App startet gleich neu …',
  offline: 'Keine Verbindung. Versuch es später nochmal.',
  unsupported: 'Updates kommen hier automatisch beim nächsten Start',
}
type UpdateState = 'idle' | 'checking' | UpdateResult

function UpdateRow() {
  const [state, setState] = useState<UpdateState>('idle')
  const busy = state === 'checking' || state === 'updating'
  const run = async () => {
    if (busy) return
    setState('checking')
    // a short minimum so the check is visible and does not flicker
    const [r] = await Promise.all([checkForUpdate(), new Promise((res) => setTimeout(res, 600))])
    setState(r)
  }
  const Icon = busy ? Loader2 : state === 'latest' ? CheckCircle2 : RefreshCw
  const color = state === 'latest' ? 'var(--color-sage)' : 'var(--accent)'
  return (
    <Row
      leading={
        <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[8px] text-white" style={{ background: color }}>
          <Icon size={18} strokeWidth={2.2} className={busy ? "animate-spin" : undefined} />
        </span>
      }
      title="Nach Updates suchen"
      subtitle={UPDATE_TEXT[state]}
      onClick={() => void run()}
    />
  )
}

function SwitchRow({ label, sub, checked, onChange }: { label: string; sub?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex min-h-[50px] items-center gap-3 border-b border-[color:var(--line)] px-4 py-2 last:border-b-0">
      <div className="min-w-0 flex-1">
        <div className="text-[17px]">{label}</div>
        {sub && <div className="text-[13px] text-[color:var(--ink-3)]">{sub}</div>}
      </div>
      <Toggle checked={checked} label={label} onChange={onChange} />
    </div>
  )
}

export function SettingsScreen() {
  const s = useSettings()
  const push = useNav((x) => x.push)
  const cards = s.todayCards ?? DEFAULT_TODAY
  const order = [...cards, ...TODAY_CARDS.map((c) => c.id).filter((c) => !cards.includes(c))]
  const move = (id: TodayCard, d: -1 | 1) => {
    const list = [...cards]
    const i = list.indexOf(id)
    const j = i + d
    if (i < 0 || j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    void saveSettings({ todayCards: list })
  }

  return (
    <Screen title="Einstellungen" back="Profil">
      <Section title="Darstellung">
        <div className="border-b border-[color:var(--line)] p-3">
          <Segmented<ThemeMode> value={s.theme} onChange={(v) => saveSettings({ theme: v })} options={[{ value: 'auto', label: 'Automatisch' }, { value: 'light', label: 'Hell' }, { value: 'dark', label: 'Dunkel' }]} />
        </div>
        <div className="grid grid-cols-6 gap-2.5 border-b border-[color:var(--line)] p-4">
          {ACCENTS.map((c) => (
            <button key={c} aria-label={`Akzentfarbe ${c}`} onClick={() => saveSettings({ accent: c })} className={cx('press aspect-square rounded-full', s.accent.toLowerCase() === c.toLowerCase() && 'ring-[3px] ring-[var(--ink)] ring-offset-2 ring-offset-[var(--surface)]')} style={{ background: c }} />
          ))}
        </div>
        <SwitchRow label="Beschriftung in der Tab-Leiste" checked={s.tabLabels !== false} onChange={(v) => saveSettings({ tabLabels: v })} />
      </Section>

      <Section title="Startseite" footer="Schalte Karten ein oder aus und ändere die Reihenfolge.">
        {order.map((id) => {
          const on = cards.includes(id)
          const i = cards.indexOf(id)
          return (
            <div key={id} className="flex min-h-[50px] items-center gap-2 border-b border-[color:var(--line)] pl-4 pr-3 last:border-b-0">
              <span className={cx('flex-1 text-[17px]', !on && 'text-[color:var(--ink-3)]')}>{TODAY_CARDS.find((c) => c.id === id)!.label}</span>
              {on && (
                <>
                  <button aria-label="Nach oben" disabled={i === 0} onClick={() => move(id, -1)} className="press grid h-8 w-8 place-items-center rounded-full bg-[var(--fill)] disabled:opacity-30"><ArrowUp size={16} /></button>
                  <button aria-label="Nach unten" disabled={i === cards.length - 1} onClick={() => move(id, 1)} className="press grid h-8 w-8 place-items-center rounded-full bg-[var(--fill)] disabled:opacity-30"><ArrowDown size={16} /></button>
                </>
              )}
              <Toggle checked={on} label={TODAY_CARDS.find((c) => c.id === id)!.label} onChange={(v) => saveSettings({ todayCards: v ? [...cards, id] : cards.filter((c) => c !== id) })} />
            </div>
          )
        })}
      </Section>

      <Section title="Training">
        <SwitchRow label="Pausen-Timer automatisch" sub="Startet nach jedem abgehakten Satz" checked={s.autoRest} onChange={(v) => saveSettings({ autoRest: v })} />
        <div className="flex min-h-[52px] items-center justify-between border-b border-[color:var(--line)] px-4"><span className="text-[17px]">Standard-Pause</span><Stepper value={s.restDefaultSec} step={15} min={15} max={600} format={formatDuration} onChange={(v) => saveSettings({ restDefaultSec: v })} /></div>
        <SwitchRow label="Sprachansagen" checked={s.voice} onChange={(v) => saveSettings({ voice: v })} />
        <SwitchRow label="Töne" checked={s.sounds} onChange={(v) => saveSettings({ sounds: v })} />
        <SwitchRow label="Haptik" sub="Leichtes Feedback beim Tippen" checked={s.haptics !== false} onChange={(v) => saveSettings({ haptics: v })} />
      </Section>

      <Section title="Kamera-Zähler">
        <SwitchRow label="Farbblitz pro Wiederholung" sub="Grün sauber, gelb okay, rot Formfehler" checked={s.repFlash !== false} onChange={(v) => saveSettings({ repFlash: v })} />
        <SwitchRow label="Skelett anzeigen" checked={s.showSkeleton !== false} onChange={(v) => saveSettings({ showSkeleton: v })} />
        <SwitchRow label="Wiederholungen ansagen" checked={s.voiceCount !== false} onChange={(v) => saveSettings({ voiceCount: v })} />
      </Section>

      <Section title="Abstände" footer="Falls Zurück-Knopf oder Tab-Leiste auf deinem iPhone zu hoch oder zu tief sitzen.">
        <div className="flex min-h-[52px] items-center justify-between border-b border-[color:var(--line)] px-4"><span className="text-[17px]">Oben</span><Stepper value={s.adjTop ?? 0} step={4} min={-60} max={60} format={(v) => `${v > 0 ? '+' : ''}${v} px`} onChange={(v) => saveSettings({ adjTop: v })} /></div>
        <div className="flex min-h-[52px] items-center justify-between px-4"><span className="text-[17px]">Tab-Leiste</span><Stepper value={s.adjBottom ?? 0} step={4} min={-60} max={60} format={(v) => `${v > 0 ? '+' : ''}${v} px`} onChange={(v) => saveSettings({ adjBottom: v })} /></div>
      </Section>

      <Section>
        <Row icon={Bell} iconColor="var(--color-danger)" title="Benachrichtigungen" chevron onClick={() => push({ name: 'notify' })} />
        <Row icon={Target} iconColor="var(--color-sage)" title="Ernährungsziele und Foto-KI" chevron onClick={() => push({ name: 'nutritionGoals' })} />
        <Row icon={Database} iconColor="var(--color-sky)" title="Daten und Backup" chevron onClick={() => push({ name: 'data' })} />
        <Row icon={Info} iconColor="var(--ink-3)" title="Version" subtitle={`Stand ${new Date(typeof __BUILD__ === "string" ? __BUILD__ : Date.now()).toLocaleString('de-CH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`} value="0.8" chevron onClick={() => push({ name: 'display' })} />
        <UpdateRow />
      </Section>
    </Screen>
  )
}
