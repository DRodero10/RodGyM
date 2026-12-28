import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { exportData, importData } from '../../data/backup'
import { RodGymDB } from '../../data/db'
import { loadPlan } from '../../data/planData'
import { resolveDay } from '../../lib/plan'
import { setPlanMode } from '../routine/routineData'
import {
  deleteSet,
  getSession,
  lastWeightFor,
  postponeDay,
  removeDayException,
  saveSet,
  setDayException,
  setSessionStatus,
  undoPostpone,
} from './sessionRepo'

const LUN = '2026-12-07'
const MAR = '2026-12-08'
const JUE = '2026-12-10'

let db: RodGymDB
beforeEach(async () => {
  db = new RodGymDB(`test-${Math.random()}`)
  await db.open()
  await db.dayTemplates.bulkPut([
    { id: 'A', name: 'Pecho', hasCardio: false, order: 0 },
    { id: 'B', name: 'Espalda', hasCardio: false, order: 1 },
  ])
  await db.templateExercises.bulkPut([
    { id: 'a1', dayTemplateId: 'A', exerciseId: 'press', order: 0, sets: 2, repsMin: 8, repsMax: 8 },
    { id: 'b1', dayTemplateId: 'B', exerciseId: 'remo', order: 0, sets: 2, repsMin: 8, repsMax: 8 },
  ])
  await db.weeklySplit.bulkPut([
    { weekday: 1, dayTemplateId: 'A' },
    { weekday: 2, dayTemplateId: 'B' },
    { weekday: 4, dayTemplateId: 'B' },
  ])
})

const press = { date: MAR, dayTemplateId: 'A', exerciseId: 'press', weightKg: 60, reps: 8 }
const remo = { date: MAR, dayTemplateId: 'B', exerciseId: 'remo', weightKg: 40, reps: 8 }
const day = async (date: string, today = JUE) => resolveDay(date, (await loadPlan(db, today)).plan).dayTemplateId

describe('cambiar entreno con series ya apuntadas', () => {
  it('la sesión sigue siendo de lo hecho hasta apuntar series del nuevo; no se pierde nada', async () => {
    await saveSet({ ...press, setNumber: 1 }, db)
    await saveSet({ ...press, setNumber: 2 }, db)
    expect(await getSession(MAR, db)).toMatchObject({ dayTemplateId: 'A', status: 'done' })

    await setDayException(MAR, 'B', db)
    expect(await getSession(MAR, db)).toMatchObject({ dayTemplateId: 'A', status: 'done' })

    const set = await saveSet({ ...remo, setNumber: 1 }, db)
    expect(await getSession(MAR, db)).toMatchObject({ dayTemplateId: 'B', status: 'partial' })
    expect(await db.workoutSessions.count()).toBe(1)
    expect(await db.setLogs.count()).toBe(3)
    expect(await lastWeightFor('press', JUE, db)).toBe(60)
    expect(await lastWeightFor('remo', JUE, db)).toBe(40)

    // Borrar lo apuntado del nuevo entreno devuelve la sesión al que sí tiene series.
    await deleteSet(set.id, db)
    expect(await getSession(MAR, db)).toMatchObject({ dayTemplateId: 'A', status: 'done' })
  })

  it('volver al plan conserva el historial', async () => {
    await setDayException(MAR, 'A', db)
    await saveSet({ ...press, setNumber: 1 }, db)
    await removeDayException(MAR, db)
    expect(await db.setLogs.count()).toBe(1)
    expect(await getSession(MAR, db)).toMatchObject({ dayTemplateId: 'A' })
    expect(await day(MAR)).toBe('B')
  })

  it('un "Hecho" marcado sin series pasa al entreno elegido; descanso lo quita', async () => {
    await setSessionStatus(MAR, 'B', 'done', db)
    await setDayException(MAR, 'A', db)
    expect(await getSession(MAR, db)).toMatchObject({ dayTemplateId: 'A', status: 'done' })
    await setDayException(MAR, null, db)
    expect(await getSession(MAR, db)).toBeUndefined()
  })

  it('en orden avanza desde lo que se apuntó', async () => {
    await setPlanMode(db, 'sequence')
    expect(await day(MAR)).toBe('A')
    await setDayException(MAR, 'B', db)
    await saveSet({ ...remo, setNumber: 1 }, db)
    expect(await day(JUE)).toBe('A')
  })
})

describe('aplazar y deshacer', () => {
  it('escribe las excepciones y deshacer deja las de antes, también el "No entrené"', async () => {
    await db.plannedDays.bulkPut([
      { date: LUN, intensity: 'light' },
      { date: MAR, dayTemplateId: 'A', note: 'x' },
    ])
    await setSessionStatus(LUN, 'A', 'skipped', db)
    const before = await db.plannedDays.toArray()
    const session = await getSession(LUN, db)

    const done = (await postponeDay(LUN, LUN, db))!
    expect(done.plan.target).toBe(MAR)
    expect(await day(LUN, LUN)).toBeNull()
    expect(await day(MAR, LUN)).toBe('A')
    expect(await day('2026-12-09', LUN)).toBe('A') // el de la excepción del martes
    expect(await getSession(LUN, db)).toBeUndefined()

    await undoPostpone(done.undo, db)
    expect(await db.plannedDays.toArray()).toEqual(before)
    expect(await getSession(LUN, db)).toEqual(session)
  })

  it('no aplaza un día con series', async () => {
    await saveSet({ ...press, date: LUN, setNumber: 1 }, db)
    expect(await postponeDay(LUN, MAR, db)).toBeNull()
    expect(await db.plannedDays.count()).toBe(0)
  })

  it('cambiar de entreno un día aplazado quita la marca de aplazado', async () => {
    await postponeDay(LUN, LUN, db)
    await setDayException(MAR, 'B', db)
    expect(await db.plannedDays.get(MAR)).toEqual({ date: MAR, dayTemplateId: 'B' })
  })
})

describe('modo de planificación en la copia', () => {
  it('se guarda y se restaura; una copia sin él queda en semanal', async () => {
    await setPlanMode(db, 'sequence')
    const backup = await exportData(db)
    await setPlanMode(db, 'weekly')
    await importData(JSON.stringify(backup), db)
    expect((await db.profile.get('me'))?.planMode).toBe('sequence')

    const old = { ...backup, data: { ...backup.data, profile: [{ id: 'me', units: 'kg' }] } }
    await importData(old, db)
    expect((await loadPlan(db, JUE)).plan.mode).toBe('weekly')
  })
})
