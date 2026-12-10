// Push reminders: permission, subscription and handing the schedule to the push server.
import { db, getSettings, saveSettings } from '@/db/db'
import { useCatalogStore } from './hooks'
import { computeRanks, GROUP_DE, tierOf } from '@/features/progress/ranks'
import { todayKey } from '@/lib/id'
import type { NotifyPrefs } from '@/lib/types'
import { PUSH_URL } from './pushConfig'
import { buildSchedule, defaultPrefs, type PushItem } from './schedule'

export type PushSupport = 'ok' | 'noserver' | 'install' | 'unsupported'

const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent)

/** Can this device get push reminders, and if not, why not. */
export function pushSupport(): PushSupport {
  if (!PUSH_URL) return 'noserver'
  if (isIos() && !isStandalone()) return 'install'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  return 'ok'
}

export async function prefsNow(): Promise<NotifyPrefs> {
  const [s, p] = await Promise.all([getSettings(), db.profile.get('me')])
  return s.notify ?? defaultPrefs(p?.daysPerWeek)
}

const b64uToBytes = (s: string) => {
  const t = s.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function subscription(create: boolean): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.ready
  const cur = await reg.pushManager.getSubscription()
  if (cur || !create) return cur
  const { publicKey } = (await (await fetch(`${PUSH_URL}/key`)).json()) as { publicKey: string }
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(publicKey) })
}

async function post(path: string, body: unknown, keepalive = false) {
  const res = await fetch(`${PUSH_URL}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive })
  if (!res.ok) throw new Error(`push ${res.status}`)
  return res.json() as Promise<{ ok?: boolean; status?: number }>
}

/** Ask for permission, subscribe and send a test message. */
export async function enablePush(): Promise<'ok' | 'denied' | PushSupport | 'error'> {
  const sup = pushSupport()
  if (sup !== 'ok') return sup
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return 'denied'
  try {
    const sub = await subscription(true)
    if (!sub) return 'error'
    await saveSettings({ notify: { ...(await prefsNow()), on: true } })
    await syncPush({ force: true })
    await post('/test', { subscription: sub.toJSON() })
    return 'ok'
  } catch {
    return 'error'
  }
}

export async function disablePush() {
  await saveSettings({ notify: { ...(await prefsNow()), on: false } })
  try {
    const sub = await subscription(false)
    if (sub) {
      await post('/remove', { subscription: sub.toJSON() }).catch(() => undefined)
      await sub.unsubscribe()
    }
  } catch {
    /* offline: the server forgets it once the phone rejects pushes */
  }
}

export async function testPush() {
  const sub = await subscription(false)
  if (!sub) throw new Error('no subscription')
  return post('/test', { subscription: sub.toJSON() })
}

/** Everything the schedule needs, read from the local database. */
async function collect(now: Date) {
  const [profile, plan, sessions, settings] = await Promise.all([db.profile.get('me'), db.plans.where('active').equals(1).first(), db.sessions.toArray(), getSettings()])
  const today = todayKey(now)
  const weekAgo = todayKey(new Date(now.getTime() - 6 * 86_400_000))
  const food = await db.foodLog.where('date').between(weekAgo, today, true, true).toArray()
  const foodDays = [...new Set(food.map((f) => f.date))]
  const planDays = plan ? plan.days.map((_, i) => plan.days[(plan.nextDay + i) % plan.days.length]).map((d) => ({ name: d.name, exercises: d.exercises.length, minutes: profile?.minutesPerSession ?? 45 })) : []
  const catalog = useCatalogStore.getState().catalog
  const fading: { name: string; label: string; fadesAt: number }[] = []
  if (catalog && profile) {
    for (const g of computeRanks(sessions, catalog, profile, now.getTime()).groups) {
      if (g.score >= 1 && g.fadesAt && g.fadesAt > now.getTime()) fading.push({ name: GROUP_DE[g.group], label: tierOf(g.score).label, fadesAt: g.fadesAt })
    }
  }
  return { profile, sessions, settings, planDays, foodDays, fading }
}

let last = ''
let timer: ReturnType<typeof setTimeout> | undefined

/**
 * Work out the reminders and give them to the push server. Cheap to call often:
 * it only talks to the server when the list changed. `extra` adds one-off items (rest timer).
 */
export async function syncPush(opts: { force?: boolean; extra?: PushItem[]; keepalive?: boolean } = {}) {
  if (pushSupport() !== 'ok' || Notification.permission !== 'granted') return
  const prefs = await prefsNow()
  const sub = await subscription(false).catch(() => null)
  if (!sub) return
  const now = new Date()
  let items: PushItem[] = []
  if (prefs.on) {
    const d = await collect(now)
    items = buildSchedule({ now, prefs, sessions: d.sessions, goalDays: d.profile?.daysPerWeek ?? 3, planDays: d.planDays, fading: d.fading, foodDays: d.foodDays })
    if (prefs.rest) items = [...(opts.extra ?? []), ...items]
    // the app icon shows a 1 while today's training is still open
    const due = items.some((i) => i.tag === `training-${todayKey(now)}` && i.at - now.getTime() < 14 * 3600_000)
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
    void (due ? nav.setAppBadge?.(1) : nav.clearAppBadge?.())?.catch(() => undefined)
  }
  const key = JSON.stringify([sub.endpoint, items.map((i) => [i.at, i.tag, i.body])])
  if (!opts.force && key === last) return
  try {
    await post('/sync', { subscription: sub.toJSON(), items }, opts.keepalive)
    last = key
  } catch {
    /* offline: next try on the next change */
  }
}

/** Debounced sync for frequent changes (logging food, finishing a set). */
export function syncPushSoon(ms = 2500) {
  clearTimeout(timer)
  timer = setTimeout(() => void syncPush(), ms)
}
