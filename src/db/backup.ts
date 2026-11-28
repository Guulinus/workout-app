import { db } from './db'

const TABLES = ['profile', 'settings', 'plans', 'sessions', 'weights', 'readiness', 'customExercises', 'foods', 'foodLog', 'water', 'recipes', 'mealPlan', 'shopping', 'measurements'] as const

export interface Backup {
  app: 'forge'
  version: 1
  exportedAt: string
  data: Record<string, unknown[]>
}

export async function exportBackup(): Promise<Backup> {
  const data: Record<string, unknown[]> = {}
  for (const t of TABLES) data[t] = await db.table(t).toArray()
  return { app: 'forge', version: 1, exportedAt: new Date().toISOString(), data }
}

export async function importBackup(backup: Backup): Promise<void> {
  if (backup?.app !== 'forge' || !backup.data) throw new Error('Diese Datei ist kein Forge-Backup.')
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = backup.data[t]
      if (!Array.isArray(rows)) continue
      await db.table(t).clear()
      await db.table(t).bulkPut(rows)
    }
  })
}

export async function downloadBackup(): Promise<void> {
  const b = await exportBackup()
  const blob = new Blob([JSON.stringify(b)], { type: 'application/json' })
  const name = `forge-backup-${b.exportedAt.slice(0, 10)}.json`
  const file = new File([blob], name, { type: 'application/json' })
  // On iPhone the share sheet lets you save to Files / iCloud Drive.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Forge Backup' })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function resetAll(): Promise<void> {
  await db.delete()
  location.reload()
}
