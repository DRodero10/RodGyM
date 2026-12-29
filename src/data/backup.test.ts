import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import { RodGymDB, SCHEMA_VERSION, TABLE_NAMES } from './db'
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

async function seedHealth(d: RodGymDB) {
  await d.waterLogs.put({ id: 'w1', date: '2026-12-09', at: '2026-12-09T10:00:00.000Z', ml: 250 })
  await d.medications.put({ id: 'm1', name: 'Ibuprofeno', dose: '1 comprimido', shape: 'round', color: 'red', times: ['08:00'], days: [1, 3], active: true })
  await d.medicationDoses.put({ id: 'm1|2026-12-09|08:00', medicationId: 'm1', date: '2026-12-09', time: '08:00', takenAt: '2026-12-09T07:01:00.000Z' })
}

/** Copia como las de antes: versión 1 y sin las tablas de salud. */
async function oldBackup(d: RodGymDB) {
  const file = await exportData(d)
  const data: Record<string, unknown[]> = { ...file.data }
  delete data.waterLogs
  delete data.medications
  delete data.medicationDoses
  return { ...file, schemaVersion: 1, data }
}

describe('backup', () => {
  it('exporta e importa (ida y vuelta)', async () => {
    await seed(db)
    const json = await exportJson(db)
    const parsed = JSON.parse(json)
    expect(parsed.app).toBe('RodGyM')
    expect(parsed.schemaVersion).toBe(SCHEMA_VERSION)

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

describe('salud en la copia', () => {
  const other = async () => {
    const d = new RodGymDB(`test-${Math.random()}`)
    await d.open()
    return d
  }

  it('ida y vuelta con agua, pastillas y ajustes', async () => {
    await seed(db)
    await seedHealth(db)
    await db.profile.update('me', { waterGoalMl: 2500, waterReminders: true, waterFrom: '08:00' })
    const d = await other()
    await importData(await exportJson(db), d)
    expect((await exportData(d)).data).toEqual((await exportData(db)).data)
    expect(await d.medicationDoses.count()).toBe(1)
  })

  it('ida y vuelta con un aparato dental; sin "kind" sigue siendo medicación', async () => {
    await seedHealth(db)
    await db.medications.put({
      id: 'd1',
      name: 'Férulas',
      dose: '',
      shape: 'aligner',
      color: 'blue',
      times: ['14:45'],
      days: [1],
      active: true,
      kind: 'dental',
      timeActions: { '14:45': 'put' },
      alignerChange: { everyDays: 14, since: '2026-12-09', current: 5, total: 20 },
    })
    const d = await other()
    await importData(await exportJson(db), d)
    expect((await exportData(d)).data).toEqual((await exportData(db)).data)
    expect((await d.medications.get('m1'))?.kind).toBeUndefined()
    expect((await d.medications.get('d1'))?.alignerChange?.current).toBe(5)
  })

  it('una copia antigua se importa y no borra el agua, las pastillas ni sus ajustes', async () => {
    await seed(db)
    const old = await oldBackup(db)
    const d = await other()
    await seedHealth(d)
    await d.profile.put({ id: 'me', units: 'kg', waterGoalMl: 3000 })
    await importData(old, d)
    expect(await d.setLogs.count()).toBe(1)
    expect(await d.waterLogs.count()).toBe(1)
    expect(await d.medications.count()).toBe(1)
    expect(await d.profile.get('me')).toMatchObject({ goal: 'muscle', waterGoalMl: 3000 })
  })

  it('una copia actual sin una tabla de salud se rechaza', async () => {
    const file = await exportData(db)
    delete (file.data as Record<string, unknown>).waterLogs
    await expect(importData(file, db)).rejects.toThrow('waterLogs')
  })

  it('subir de la versión 1 a la 2 conserva los datos', async () => {
    const name = `migracion-${Math.random()}`
    const v1 = new Dexie(name)
    v1.version(1).stores({
      profile: 'id',
      exercises: 'id, muscleGroup, name',
      dayTemplates: 'id',
      templateExercises: 'id, dayTemplateId, exerciseId',
      weeklySplit: 'weekday',
      trainingBlocks: 'id, startDate',
      plannedDays: 'date',
      workoutSessions: 'id, date, dayTemplateId',
      setLogs: 'id, sessionId, exerciseId',
      cardioLogs: 'id, sessionId',
    })
    await v1.table('profile').put({ id: 'me', units: 'kg', goal: 'muscle' })
    await v1.table('setLogs').put({ id: 'l1', sessionId: 's1', exerciseId: 'e1', setNumber: 1, weightKg: 80, reps: 6 })
    v1.close()

    const upgraded = new RodGymDB(name)
    await upgraded.open()
    expect(upgraded.tables.map((t) => t.name).sort()).toEqual([...TABLE_NAMES].sort())
    expect((await upgraded.profile.get('me'))?.goal).toBe('muscle')
    expect(await upgraded.setLogs.count()).toBe(1)
    expect(await upgraded.waterLogs.count()).toBe(0)
  })
})
