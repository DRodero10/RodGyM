import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { RodGymDB } from './db'
import { exportData, exportJson, importData } from './backup'
import { defaultRepsOf, updateDefaultReps } from './profile'

let db: RodGymDB
beforeEach(async () => {
  db = new RodGymDB(`test-${Math.random()}`)
  await db.open()
})

async function seed(d: RodGymDB) {
  await d.profile.put({ id: 'me', units: 'kg', goal: 'muscle' })
  await d.exercises.put({ id: 'e1', name: 'Sentadilla', variant: 'Hack squat', muscleGroup: 'Cuádriceps', isCustom: false })
  await d.dayTemplates.put({ id: 't1', name: 'Pierna', hasCardio: false })
  await d.weeklySplit.put({ weekday: 3, dayTemplateId: 't1' })
  await d.plannedDays.put({ date: '2026-12-09', dayTemplateId: null })
  await d.workoutSessions.put({ id: 's1', date: '2026-12-09', dayTemplateId: 't1', status: 'done' })
  await d.setLogs.put({ id: 'l1', sessionId: 's1', exerciseId: 'e1', setNumber: 1, weightKg: 80, reps: 6 })
  await d.cardioLogs.put({ id: 'c1', sessionId: 's1', minutes: 20, km: 3 })
}

describe('backup', () => {
  it('exporta e importa (ida y vuelta)', async () => {
    await seed(db)
    const json = await exportJson(db)
    const parsed = JSON.parse(json)
    expect(parsed.app).toBe('RodGyM')
    expect(parsed.schemaVersion).toBe(1)

    const other = new RodGymDB(`test-${Math.random()}`)
    await other.open()
    await other.exercises.put({ id: 'viejo', name: 'x', muscleGroup: 'y', isCustom: true })
    await importData(json, other)
    expect(await other.exercises.toArray()).toHaveLength(1) // reemplaza todo
    expect((await exportData(other)).data).toEqual((await exportData(db)).data)
  })

  it('incluye las repeticiones por defecto y admite copias antiguas sin ellas', async () => {
    await seed(db)
    const old = await exportJson(db) // sin defaultReps, como las copias anteriores
    await updateDefaultReps(db, () => 12)
    const withSetting = await exportJson(db)

    await importData(old, db)
    expect(defaultRepsOf(await db.profile.get('me'))).toBe(10)
    await importData(withSetting, db)
    expect(defaultRepsOf(await db.profile.get('me'))).toBe(12)
  })

  it('rechaza archivos inválidos sin tocar los datos', async () => {
    await seed(db)
    await expect(importData('no es json', db)).rejects.toThrow()
    await expect(importData({ app: 'otra' }, db)).rejects.toThrow()
    await expect(importData({ app: 'RodGyM', schemaVersion: 1, data: {} }, db)).rejects.toThrow()
    expect(await db.setLogs.count()).toBe(1)
  })

  it('si falla a mitad de importación se revierte', async () => {
    await seed(db)
    const bad = await exportData(db)
    bad.data.dayTemplates = [{ id: 'dup', name: 'a', hasCardio: false }, { id: 'dup', name: 'b', hasCardio: false }]
    await expect(importData(bad, db)).rejects.toThrow()
    expect(await db.dayTemplates.count()).toBe(1)
    expect((await db.dayTemplates.get('t1'))?.name).toBe('Pierna')
  })
})
