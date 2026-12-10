import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { db } from '@/db/db'
import { useWorkout } from '@/features/workout/workoutStore'
import { todayKey } from '@/lib/id'
import { useActivePlan, useCatalog, useSessions, useSetting } from './hooks'
import { useNav, type Tab } from './nav'
import { syncPush, syncPushSoon } from './notify'

/** Where a tapped notification leads ("?go=…"). */
function go(where: string) {
  const nav = useNav.getState()
  const tabs: Record<string, Tab> = { nutrition: 'nutrition', progress: 'progress', training: 'training', today: 'today' }
  if (where === 'workout') {
    void db.plans.where('active').equals(1).first().then((p) => {
      if (p && !useWorkout.getState().session) nav.openWorkout({ dayId: p.days[p.nextDay]?.id })
      else nav.setTab('training')
    })
  } else if (where === 'ranks') {
    nav.setTab('progress')
    nav.push({ name: 'ranks' })
  } else if (tabs[where]) nav.setTab(tabs[where])
}

/**
 * Keeps the reminders on the push server in step with your data, and follows taps on
 * notifications. While a rest runs and you leave the app, the end of the rest is sent too.
 */
export function NotifySync() {
  const sessions = useSessions()
  const plan = useActivePlan()
  const catalog = useCatalog()
  const prefs = useSetting((s) => s.notify)
  const food = useLiveQuery(() => db.foodLog.where('date').equals(todayKey()).count(), [])

  useEffect(() => {
    if (catalog) syncPushSoon(1500)
  }, [sessions, plan, catalog, prefs, food])

  useEffect(() => {
    const p = new URLSearchParams(location.search).get('go')
    if (p) {
      history.replaceState(null, '', location.pathname)
      setTimeout(() => go(p), 300)
    }
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === 'forge-go') go(String(e.data.go))
    }
    navigator.serviceWorker?.addEventListener('message', onMsg)
    const onVis = () => {
      const w = useWorkout.getState()
      if (document.visibilityState === 'hidden') {
        const left = (w.restUntil ?? 0) - Date.now()
        const cur = w.session?.exercises[w.current]
        const extra = left > 8000 ? [{ at: w.restUntil!, tag: 'rest', title: 'Pause vorbei', body: cur ? `Weiter mit ${catalog?.get(cur.exerciseId)?.title ?? 'dem nächsten Satz'}.` : 'Weiter geht es.', url: './', urgent: true }] : []
        void syncPush({ extra, keepalive: true })
      } else void syncPush()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      navigator.serviceWorker?.removeEventListener('message', onMsg)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [catalog])
  return null
}
