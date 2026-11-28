import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { db } from './db'
import { exportBackup, importBackup } from './backup'

describe('backup', () => {
  it('round-trips all data', async () => {
    await db.weights.put({ id: 'w1', date: '2026-11-01', kg: 80 })
    await db.settings.put({ id: 'app', theme: 'dark', accent: '#000', units: 'kg', voice: false, sounds: true, autoRest: true, restDefaultSec: 60, geminiModel: 'x', waterGoalMl: 2000 })
    const b = await exportBackup()
    await db.weights.clear()
    await db.settings.clear()
    await importBackup(JSON.parse(JSON.stringify(b)))
    expect(await db.weights.get('w1')).toMatchObject({ kg: 80 })
    expect((await db.settings.get('app'))?.theme).toBe('dark')
  })
  it('rejects foreign files', async () => {
    await expect(importBackup({ foo: 1 } as never)).rejects.toThrow('kein Forge-Backup')
  })
})
