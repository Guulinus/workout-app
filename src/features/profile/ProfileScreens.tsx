import { Database, Download, Dumbbell, Info, Palette, Smartphone, Timer, Trash2, Upload, User } from 'lucide-react'
import { useRef, useState } from 'react'
import { useProfile, useSettings } from '@/app/hooks'
import { useNav } from '@/app/nav'
import { db, saveSettings } from '@/db/db'
import { downloadBackup, importBackup, resetAll } from '@/db/backup'
import { isStandalone, formatDuration } from '@/lib/device'
import { bmi, bmr, macroTargets, tdee, ACTIVITY_DE } from '@/lib/tdee'
import { age } from '@/features/plan/generator'
import type { Activity, Profile, ThemeMode } from '@/lib/types'
import { EXPERIENCE, EquipmentList, GOALS, LIMITATIONS } from '@/features/onboarding/Onboarding'
import { Button, Row, Screen, Section, Segmented, Sheet, Stepper, TextField, Toggle, cx } from '@/ui'

const ACCENTS = ['#FF6A3D', '#FF3D6E', '#9B6BD6', '#4D9DE0', '#2FB5A8', '#4FB286', '#F5B83D', '#8E8E93']

export function ProfileScreen() {
  const profile = useProfile()
  const push = useNav((s) => s.push)
  const standalone = isStandalone()
  if (!profile) return <Screen title="Profil">{null}</Screen>
  const m = macroTargets(profile)
  return (
    <Screen title="Profil">
      <div className="mx-4 mt-2 flex items-center gap-4 rounded-[18px] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]">
        <div className="title-round grid h-16 w-16 place-items-center rounded-full bg-[var(--accent)] text-[28px] font-bold text-white">{(profile.name || 'Du').slice(0, 1).toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[20px] font-semibold">{profile.name || 'Dein Profil'}</div>
          <div className="text-[15px] text-[color:var(--ink-2)]">{age(profile)} Jahre, {profile.heightCm} cm, {profile.weightKg} kg</div>
        </div>
      </div>
      {!standalone && (
        <div className="mx-4 mt-4 flex gap-3 rounded-[16px] bg-[color-mix(in_srgb,var(--color-sky)_12%,transparent)] p-4">
          <Smartphone size={22} className="mt-0.5 shrink-0 text-[color:var(--color-sky)]" />
          <p className="text-[15px] leading-snug">Als App installieren: In Safari auf das Teilen-Symbol tippen und „Zum Home-Bildschirm“ wählen. Dann startet Forge im Vollbild und funktioniert offline.</p>
        </div>
      )}
      <Section>
        <Row icon={User} iconColor="var(--accent)" title="Persönliche Daten" chevron onClick={() => push({ name: 'editProfile' })} />
        <Row icon={Dumbbell} iconColor="var(--color-ember)" title="Equipment" value={`${profile.equipment.length - 1}`} chevron onClick={() => push({ name: 'equipment' })} />
        <Row icon={Timer} iconColor="var(--color-plum)" title="Training" chevron onClick={() => push({ name: 'trainingSettings' })} />
        <Row icon={Palette} iconColor="var(--color-sky)" title="Darstellung" chevron onClick={() => push({ name: 'appearance' })} />
        <Row icon={Database} iconColor="var(--color-sage)" title="Daten und Backup" chevron onClick={() => push({ name: 'data' })} />
      </Section>
      <h2 className="mx-8 mb-1.5 mt-6 text-[13px] font-medium text-[color:var(--ink-2)]">Dein Bedarf</h2>
      <div className="mx-4 grid grid-cols-2 gap-2.5">
        {[
          ['Tagesziel', `${m.kcal}`, 'kcal'],
          ['Protein', `${m.protein}`, 'g pro Tag'],
          ['Grundumsatz', `${bmr(profile)}`, 'kcal in Ruhe'],
          ['Gesamtumsatz', `${tdee(profile)}`, 'kcal mit Alltag'],
          ['BMI', `${bmi(profile)}`, ''],
          ['Kohlenh. / Fett', `${m.carbs} / ${m.fat}`, 'g pro Tag'],
        ].map(([k, v, u]) => (
          <div key={k} className="rounded-[14px] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow-soft)]">
            <div className="text-[13px] text-[color:var(--ink-2)]">{k}</div>
            <div className="num text-[20px] font-bold leading-tight">{v} <span className="text-[13px] font-medium text-[color:var(--ink-3)]">{u}</span></div>
          </div>
        ))}
      </div>
      <p className="mx-8 mt-1.5 text-[13px] text-[color:var(--ink-3)]">Berechnet nach Mifflin-St Jeor mit deinem Aktivitätslevel und Ziel. Anpassen unter Ernährung → Ziele.</p>
      <Section footer="Forge ist kostenlos und speichert alles nur auf deinem Gerät. Übungsdaten: free-exercise-db (Public Domain).">
        <Row icon={Info} iconColor="var(--ink-3)" title="Version" value="0.5" chevron onClick={() => push({ name: 'display' })} />
      </Section>
    </Screen>
  )
}

export function EditProfileScreen() {
  const profile = useProfile()
  if (!profile) return <Screen title="Persönliche Daten" back>{null}</Screen>
  const up = async (patch: Partial<Profile>) => {
    const next = { ...profile, ...patch }
    await db.profile.put(next)
    const m = macroTargets(next)
    await saveSettings({ kcalTarget: m.kcal, proteinTarget: m.protein, carbsTarget: m.carbs, fatTarget: m.fat })
  }
  const thisYear = new Date().getFullYear()
  return (
    <Screen title="Persönliche Daten" back="Profil">
      <Section>
        <TextField label="Name" value={profile.name} onChange={(v) => up({ name: v })} placeholder="Optional" />
      </Section>
      <div className="mx-4 mt-4">
        <Segmented value={profile.sex} onChange={(v) => up({ sex: v })} options={[{ value: 'male', label: 'Mann' }, { value: 'female', label: 'Frau' }]} />
      </div>
      <Section>
        <div className="flex min-h-[52px] items-center justify-between border-b border-[color:var(--line)] px-4"><span>Jahrgang</span><Stepper value={profile.birthYear} min={1930} max={thisYear - 12} onChange={(v) => up({ birthYear: v })} /></div>
        <div className="flex min-h-[52px] items-center justify-between border-b border-[color:var(--line)] px-4"><span>Grösse</span><Stepper value={profile.heightCm} min={120} max={230} format={(v) => `${v} cm`} onChange={(v) => up({ heightCm: v })} /></div>
        <div className="flex min-h-[52px] items-center justify-between px-4"><span>Gewicht</span><Stepper value={profile.weightKg} step={0.5} min={30} max={250} format={(v) => `${v} kg`} onChange={(v) => up({ weightKg: v })} /></div>
      </Section>
      <Section title="Erfahrung">
        {EXPERIENCE.map((e) => <Row key={e.value} title={e.label} subtitle={e.text} onClick={() => up({ experience: e.value })} right={profile.experience === e.value ? <span className="text-[color:var(--accent)]">✓</span> : undefined} />)}
      </Section>
      <Section title="Alltag">
        {(Object.keys(ACTIVITY_DE) as Activity[]).map((a) => <Row key={a} title={ACTIVITY_DE[a]} onClick={() => up({ activity: a })} right={profile.activity === a ? <span className="text-[color:var(--accent)]">✓</span> : undefined} />)}
      </Section>
      <Section title="Ziel">
        {GOALS.map((g) => <Row key={g.value} icon={g.icon} iconColor={g.color} title={g.label} onClick={() => up({ goal: g.value })} right={profile.goal === g.value ? <span className="text-[color:var(--accent)]">✓</span> : undefined} />)}
      </Section>
      <Section title="Beschwerden" footer="Wirkt beim nächsten neu erstellten Plan und bei Tausch-Vorschlägen.">
        {LIMITATIONS.map((l) => (
          <div key={l.value} className="flex min-h-[46px] items-center border-b border-[color:var(--line)] px-4 last:border-b-0">
            <span className="flex-1">{l.label}</span>
            <Toggle checked={profile.limitations.includes(l.value)} label={l.label} onChange={(on) => up({ limitations: on ? [...profile.limitations, l.value] : profile.limitations.filter((x) => x !== l.value) })} />
          </div>
        ))}
      </Section>
    </Screen>
  )
}

export function EquipmentScreen() {
  const profile = useProfile()
  if (!profile) return <Screen title="Equipment" back>{null}</Screen>
  return (
    <Screen title="Equipment" back="Profil">
      <p className="px-5 text-[15px] text-[color:var(--ink-2)]">Tausch-Vorschläge und neue Pläne nutzen nur, was du hier auswählst.</p>
      <EquipmentList value={profile} onChange={(patch) => db.profile.put({ ...profile, ...patch })} />
    </Screen>
  )
}

export function AppearanceScreen() {
  const s = useSettings()
  return (
    <Screen title="Darstellung" back="Profil">
      <Section title="Modus">
        <div className="p-3">
          <Segmented<ThemeMode> value={s.theme} onChange={(v) => saveSettings({ theme: v })} options={[{ value: 'auto', label: 'Automatisch' }, { value: 'light', label: 'Hell' }, { value: 'dark', label: 'Dunkel' }]} />
        </div>
      </Section>
      <Section title="Akzentfarbe">
        <div className="grid grid-cols-8 gap-2 p-4">
          {ACCENTS.map((c) => (
            <button key={c} aria-label={`Akzentfarbe ${c}`} onClick={() => saveSettings({ accent: c })} className={cx('press aspect-square rounded-full', s.accent.toLowerCase() === c.toLowerCase() && 'ring-[3px] ring-[var(--ink)] ring-offset-2 ring-offset-[var(--surface)]')} style={{ background: c }} />
          ))}
        </div>
      </Section>
      <Section title="Abstände" footer="Falls Zurück-Knopf oder Tab-Leiste auf deinem iPhone zu hoch oder zu tief sitzen. Die Änderung siehst du sofort.">
        <div className="flex min-h-[52px] items-center justify-between border-b border-[color:var(--line)] px-4"><span>Oben</span><Stepper value={s.adjTop ?? 0} step={4} min={-60} max={60} format={(v) => `${v > 0 ? '+' : ''}${v} px`} onChange={(v) => saveSettings({ adjTop: v })} /></div>
        <div className="flex min-h-[52px] items-center justify-between px-4"><span>Tab-Leiste</span><Stepper value={s.adjBottom ?? 0} step={4} min={-60} max={60} format={(v) => `${v > 0 ? '+' : ''}${v} px`} onChange={(v) => saveSettings({ adjBottom: v })} /></div>
      </Section>
    </Screen>
  )
}

export function TrainingSettingsScreen() {
  const s = useSettings()
  return (
    <Screen title="Training" back="Profil">
      <Section footer="Startet nach jedem abgehakten Satz automatisch den Pausen-Timer.">
        <div className="flex min-h-[46px] items-center px-4"><span className="flex-1">Pausen-Timer automatisch</span><Toggle checked={s.autoRest} label="Pausen-Timer automatisch" onChange={(v) => saveSettings({ autoRest: v })} /></div>
        <div className="flex min-h-[52px] items-center justify-between px-4"><span>Standard-Pause</span><Stepper value={s.restDefaultSec} step={15} min={15} max={600} format={formatDuration} onChange={(v) => saveSettings({ restDefaultSec: v })} /></div>
      </Section>
      <Section footer="Ansagen und Töne funktionieren, solange die App offen ist. Den Stummschalter am iPhone beachten.">
        <div className="flex min-h-[46px] items-center border-b border-[color:var(--line)] px-4"><span className="flex-1">Sprachansagen</span><Toggle checked={s.voice} label="Sprachansagen" onChange={(v) => saveSettings({ voice: v })} /></div>
        <div className="flex min-h-[46px] items-center px-4"><span className="flex-1">Töne</span><Toggle checked={s.sounds} label="Töne" onChange={(v) => saveSettings({ sounds: v })} /></div>
      </Section>
    </Screen>
  )
}

export function DataScreen() {
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  return (
    <Screen title="Daten und Backup" back="Profil">
      <p className="px-5 text-[15px] text-[color:var(--ink-2)]">Alles bleibt auf diesem iPhone. Sichere regelmässig ein Backup, zum Beispiel in iCloud Drive, falls du das Gerät wechselst.</p>
      <Section>
        <Row icon={Download} iconColor="var(--color-sage)" title="Backup exportieren" onClick={() => downloadBackup().catch(() => setMsg('Export fehlgeschlagen.'))} />
        <Row icon={Upload} iconColor="var(--color-sky)" title="Backup importieren" onClick={() => file.current?.click()} />
      </Section>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          try {
            await importBackup(JSON.parse(await f.text()))
            setMsg('Backup importiert.')
            setTimeout(() => location.reload(), 800)
          } catch (err) {
            setMsg((err as Error).message || 'Import fehlgeschlagen.')
          }
          e.target.value = ''
        }}
      />
      {msg && <p className="mx-5 mt-3 text-[15px] font-medium text-[color:var(--accent)]">{msg}</p>}
      <Section>
        <Row icon={Trash2} iconColor="var(--color-danger)" title="Alle Daten löschen" destructive onClick={() => setConfirm(true)} />
      </Section>
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Alle Daten löschen?">
        <p className="mx-6 text-center text-[15px] text-[color:var(--ink-2)]">Profil, Plan, Verlauf und Einstellungen werden von diesem Gerät gelöscht. Das lässt sich nur mit einem Backup rückgängig machen.</p>
        <div className="mx-4 mt-5 space-y-2">
          <Button variant="danger" className="w-full" onClick={resetAll}>Endgültig löschen</Button>
          <Button variant="plain" className="w-full" onClick={() => setConfirm(false)}>Abbrechen</Button>
        </div>
      </Sheet>
    </Screen>
  )
}

export function DisplayInfoScreen() {
  const probe = (prop: string) => {
    const el = document.createElement('div')
    el.style.cssText = `position:fixed;${prop}:env(safe-area-inset-${prop});visibility:hidden`
    document.body.appendChild(el)
    const v = getComputedStyle(el)[prop as 'top']
    el.remove()
    return v
  }
  const rows: [string, string][] = [
    ['Bildschirm', `${screen.width} × ${screen.height}`],
    ['Fenster', `${innerWidth} × ${innerHeight}`],
    ['Abstand unten (iOS)', probe('bottom')],
    ['Abstand unten (App)', getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom').trim()],
    ['Abstand oben (iOS)', probe('top')],
    ['Abstand oben (App)', getComputedStyle(document.documentElement).getPropertyValue('--safe-top-min').trim() || '0px'],
    ['Abstand unten', probe('bottom')],
    ['Als App gestartet', isStandalone() ? 'Ja' : 'Nein (Browser)'],
    ['Pixeldichte', `${devicePixelRatio}x`],
  ]
  return (
    <Screen title="Display-Info" back="Profil">
      <p className="px-5 text-[15px] text-[color:var(--ink-2)]">Hilft beim Anpassen der Abstände an dein iPhone. Mach bei Darstellungsproblemen einen Screenshot dieser Seite.</p>
      <Section>
        {rows.map(([k, v]) => <Row key={k} title={k} value={v} />)}
      </Section>
    </Screen>
  )
}
