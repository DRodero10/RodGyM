import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { RodGymDB } from '../../data/db'
import {
  computeAutoStatus,
  deleteSet,
  getOrCreateSession,
  getSession,
  lastWeightFor,
  loadHistory,
  saveCardio,
  removeDayException,
  saveSet,
  setDayException,
  setSessionStatus,
  toggleSessionStatus,
} from './sessionRepo'
import { parseNum, parseReps, rirText, targetText } from './dayLogic'

let db: RodGymDB
beforeEach(async () => {
  db = new RodGymDB(`test-${Math.random()}`)
  await db.open()
  await db.dayTemplates.put({ id: 't1', name: 'Pierna', hasCardio: true })
  await db.templateExercises.bulkPut([
    { id: 'a', dayTemplateId: 't1', exerciseId: 'e1', order: 1, sets: 2, repsMin: 6, repsMax: 8, rirTarget: 1 },
    { id: 'b', dayTemplateId: 't1', exerciseId: 'e2', order: 2, sets: 1, repsMin: 8, repsMax: 8, rirTarget: 2 },
  ])
})

const base = { dayTemplateId: 't1', exerciseId: 'e1', weightKg: 60, reps: 6 }

describe('sessionRepo', () => {
  it('computeAutoStatus', () => {
    expect(computeAutoStatus(0, 3)).toBeNull()
    expect(computeAutoStatus(2, 3)).toBe('partial')
    expect(computeAutoStatus(3, 3)).toBe('done')
  })

  it('getOrCreateSession no duplica', async () => {
    const a = await getOrCreateSession('2026-12-09', 't1', db)
    const b = await getOrCreateSession('2026-12-09', 't1', db)
    expect(a.id).toBe(b.id)
    expect(await db.workoutSessions.count()).toBe(1)
  })

  it('saveSet crea la sesión, actualiza y calcula estado', async () => {
    await saveSet({ ...base, date: '2026-12-09', setNumber: 1 }, db)
    expect((await getSession('2026-12-09', db))!.status).toBe('partial')
    await saveSet({ ...base, date: '2026-12-09', setNumber: 1, weightKg: 62.5 }, db)
    expect(await db.setLogs.count()).toBe(1)
    expect((await db.setLogs.toArray())[0]!.weightKg).toBe(62.5)
    await saveSet({ ...base, date: '2026-12-09', setNumber: 2 }, db)
    await saveSet({ ...base, exerciseId: 'e2', date: '2026-12-09', setNumber: 1 }, db)
    expect((await getSession('2026-12-09', db))!.status).toBe('done')
  })

  it('deleteSet recalcula; el estado manual se respeta', async () => {
    const l = await saveSet({ ...base, date: '2026-12-09', setNumber: 1 }, db)
    await saveSet({ ...base, date: '2026-12-09', setNumber: 2 }, db)
    await saveSet({ ...base, exerciseId: 'e2', date: '2026-12-09', setNumber: 1 }, db)
    await deleteSet(l.id, db)
    expect((await getSession('2026-12-09', db))!.status).toBe('partial')
    await setSessionStatus('2026-12-09', 't1', 'skipped', db)
    await saveSet({ ...base, date: '2026-12-09', setNumber: 1 }, db)
    expect((await getSession('2026-12-09', db))!.status).toBe('skipped')
  })

  it('saveSet doble a la vez no duplica; deleteSet borra también duplicados', async () => {
    const input = { ...base, date: '2026-12-09', setNumber: 1 }
    const [a, b] = await Promise.all([saveSet(input, db), saveSet(input, db)])
    expect(a.id).toBe(b.id)
    expect(await db.setLogs.count()).toBe(1)
    await db.setLogs.add({ ...a, id: 'dup' })
    await saveSet({ ...input, setNumber: 2 }, db)
    await deleteSet(a.id, db)
    expect((await db.setLogs.toArray()).map((l) => l.setNumber)).toEqual([2])
  })

  it('deleteSet borra la sesión que se queda vacía, salvo con cardio o estado manual', async () => {
    const one = () => saveSet({ ...base, date: '2026-12-09', setNumber: 1 }, db)
    await deleteSet((await one()).id, db)
    expect(await db.workoutSessions.count()).toBe(0)
    const l = await one()
    await saveCardio('2026-12-09', 't1', { minutes: 10 }, db)
    await deleteSet(l.id, db)
    expect(await db.workoutSessions.count()).toBe(1)
    await setSessionStatus('2026-12-09', 't1', 'done', db)
    await saveCardio('2026-12-09', 't1', {}, db)
    await deleteSet((await one()).id, db)
    expect((await getSession('2026-12-09', db))!.status).toBe('done')
  })

  it('deleteSet es atómico: si falla el recálculo, la serie no se borra', async () => {
    const l = await saveSet({ ...base, date: '2026-12-09', setNumber: 1 }, db)
    await saveSet({ ...base, date: '2026-12-09', setNumber: 2 }, db)
    await saveSet({ ...base, exerciseId: 'e2', date: '2026-12-09', setNumber: 1 }, db)
    const boom = () => {
      throw new Error('boom')
    }
    db.workoutSessions.hook('updating', boom)
    await expect(deleteSet(l.id, db)).rejects.toThrow()
    db.workoutSessions.hook('updating').unsubscribe(boom)
    expect(await db.setLogs.count()).toBe(3)
  })

  it('lastWeightFor usa la sesión anterior, no la actual ni futuras', async () => {
    expect(await lastWeightFor('e1', '2026-12-09', db)).toBeNull()
    await saveSet({ ...base, date: '2026-12-02', setNumber: 1, weightKg: 55 }, db)
    await saveSet({ ...base, date: '2026-12-05', setNumber: 1, weightKg: 60 }, db)
    await saveSet({ ...base, date: '2026-12-09', setNumber: 1, weightKg: 70 }, db)
    expect(await lastWeightFor('e1', '2026-12-09', db)).toBe(60)
    const h = await loadHistory(['e1'], '2026-12-09', db)
    expect(h.e1!.lastSets).toHaveLength(1)
    expect(h.e1!.marks!.maxWeight).toBe(70)
  })

  it('saveCardio y setDayException', async () => {
    await saveCardio('2026-12-09', 't1', { minutes: 20, km: 3 }, db)
    await saveCardio('2026-12-09', 't1', { minutes: 25, km: 3 }, db)
    expect(await db.cardioLogs.count()).toBe(1)
    await saveCardio('2026-12-09', 't1', {}, db)
    expect(await db.cardioLogs.count()).toBe(0)
    await setDayException('2026-12-10', 't1', db)
    expect(await db.plannedDays.get('2026-12-10')).toEqual({ date: '2026-12-10', dayTemplateId: 't1' })
  })

  it('saveCardio vacío no crea sesión; al vaciarlo la borra salvo que tenga algo más', async () => {
    const date = '2026-12-09'
    await saveCardio(date, 't1', {}, db)
    await saveCardio(date, 't1', { minutes: 0 }, db)
    expect(await db.workoutSessions.count()).toBe(0)
    await saveCardio(date, 't1', { minutes: 10 }, db)
    await saveCardio(date, 't1', {}, db)
    expect(await db.workoutSessions.count()).toBe(0)
    await saveSet({ ...base, date, setNumber: 1 }, db)
    await saveCardio(date, 't1', { km: 2 }, db)
    await saveCardio(date, 't1', {}, db)
    expect(await db.workoutSessions.count()).toBe(1)
  })

  it('saveCardio no escribe si nada cambia', async () => {
    await saveCardio('2026-12-09', 't1', { minutes: 10 }, db)
    let writes = 0
    const count = () => void writes++
    db.cardioLogs.hook('updating', count)
    await saveCardio('2026-12-09', 't1', { minutes: 10 }, db)
    db.cardioLogs.hook('updating').unsubscribe(count)
    expect(writes).toBe(0)
  })

  it('toggleSessionStatus marca y desmarca', async () => {
    const date = '2026-12-09'
    await toggleSessionStatus(date, 't1', 'done', db)
    expect(await getSession(date, db)).toMatchObject({ status: 'done', statusManual: true })
    await toggleSessionStatus(date, 't1', 'skipped', db)
    expect((await getSession(date, db))!.status).toBe('skipped')
    await toggleSessionStatus(date, 't1', 'skipped', db)
    expect(await getSession(date, db)).toBeUndefined()
    await saveSet({ ...base, date, setNumber: 1 }, db)
    await toggleSessionStatus(date, 't1', 'done', db)
    await toggleSessionStatus(date, 't1', 'done', db)
    expect(await getSession(date, db)).toMatchObject({ status: 'partial', statusManual: false })
  })

  it('removeDayException quita el cambio y conserva el historial', async () => {
    const date = '2026-12-09'
    await setDayException(date, 't1', db)
    await setSessionStatus(date, 't1', 'done', db)
    await removeDayException(date, db)
    expect(await db.plannedDays.get(date)).toBeUndefined()
    expect(await db.workoutSessions.count()).toBe(0)
    await db.plannedDays.put({ date, dayTemplateId: 't1', intensity: 'light' })
    await saveSet({ ...base, date, setNumber: 1 }, db)
    await removeDayException(date, db)
    expect(await db.plannedDays.get(date)).toEqual({ date, intensity: 'light' })
    expect(await db.setLogs.count()).toBe(1)
    expect(await db.workoutSessions.count()).toBe(1)
  })

  it('reps enteras ≥ 1 y kg con coma o punto ≥ 0', async () => {
    for (const bad of ['', '0', '-1', '2,5', '1.5', 'abc', '1e3']) expect(parseReps(bad)).toBeUndefined()
    expect(parseReps('12')).toBe(12)
    expect(parseNum('62,5')).toBe(62.5)
    expect(parseNum('62.5')).toBe(62.5)
    expect(parseNum('0')).toBe(0)
    for (const bad of ['', '-1', ',', '0x10', '1e3']) expect(parseNum(bad)).toBeUndefined()
    await expect(saveSet({ ...base, date: '2026-12-09', setNumber: 1, reps: 0 }, db)).rejects.toThrow()
    await expect(saveSet({ ...base, date: '2026-12-09', setNumber: 1, reps: 1.5 }, db)).rejects.toThrow()
    expect(await db.workoutSessions.count()).toBe(0)
  })

  it('textos', () => {
    expect(rirText([{ rirTarget: 1 }, { rirTarget: 2 }])).toBe('a 1–2 repeticiones del fallo')
    expect(rirText([{ rirTarget: 2 }])).toBe('a 2 repeticiones del fallo')
    expect(targetText({ sets: 4, repsMin: 6, repsMax: 6 }, 60)).toBe('4 × 60 kg · 6')
    expect(targetText({ sets: 3, repsMin: 6, repsMax: 8 }, null)).toBe('3 × — kg · 6–8')
  })
})
