import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { saveSet } from '../features/day/sessionRepo'
import { clearRoutine, createCustomExercise, deleteDayTemplate } from '../features/routine/routineData'
import { resolveDay } from '../lib/plan'
import { RodGymDB } from './db'
import { applyImport, type RoutineFile } from './routineFile'
import { loadExampleRoutine } from './seed'

const routine: RoutineFile = {
  dias: [
    {
      nombre: 'Full Body',
      cardio: false,
      ejercicios: [{ nombre: 'Press banca', variante: 'Barra', series: 1, repsMin: 10, repsMax: 10, rir: 2, descansoSeg: 90, unidad: 'reps' }],
    },
  ],
}
const set = { exerciseId: 'press-banca-barra', setNumber: 1, weightKg: 40, reps: 10 }

let db: RodGymDB
const templateId = async (name: string) => (await db.dayTemplates.toArray()).find((t) => t.name === name)!.id
beforeEach(async () => {
  db = new RodGymDB(`t-${Math.random()}`)
  await db.open()
  await loadExampleRoutine(db, '2026-12-10')
})

describe('referencias a plantillas borradas', () => {
  it('resolveDay las ignora (excepción y split)', async () => {
    const data = {
      weeklySplit: [{ weekday: 4 as const, dayTemplateId: 'borrada' }],
      plannedDays: [{ date: '2026-12-10', dayTemplateId: 'otra-borrada' }],
      trainingBlocks: [],
      dayTemplates: [],
    }
    expect(resolveDay('2026-12-10', data)).toMatchObject({ dayTemplateId: null, intensity: null, isException: false })
    expect(resolveDay('2026-12-10', { ...data, weeklySplit: [{ weekday: 4, dayTemplateId: 'a' }], dayTemplates: [{ id: 'a' }] }).dayTemplateId).toBe('a')
  })

  it('reemplazar al importar limpia excepciones y conserva el historial', async () => {
    const old = await templateId('Espalda')
    await db.plannedDays.bulkAdd([
      { date: '2026-12-11', dayTemplateId: old },
      { date: '2026-12-12', dayTemplateId: old, intensity: 'light' },
      { date: '2026-12-13', dayTemplateId: null },
    ])
    await saveSet({ date: '2026-12-10', dayTemplateId: old, ...set }, db)
    await applyImport(routine, db, 'replace')
    expect(await db.plannedDays.toArray()).toEqual([
      { date: '2026-12-12', intensity: 'light' },
      { date: '2026-12-13', dayTemplateId: null },
    ])
    expect(await db.workoutSessions.count()).toBe(1)
    expect(await db.setLogs.count()).toBe(1)
  })

  it('borrar un día limpia sus excepciones', async () => {
    const id = await templateId('Espalda')
    await db.plannedDays.add({ date: '2026-12-11', dayTemplateId: id })
    await deleteDayTemplate(db, id)
    expect(await db.plannedDays.count()).toBe(0)
  })

  it('una sesión huérfana pasa a la plantilla nueva y recalcula su estado', async () => {
    await saveSet({ date: '2026-12-10', dayTemplateId: await templateId('Espalda'), ...set, exerciseId: 'dominadas' }, db)
    await applyImport(routine, db, 'replace')
    const id = await templateId('Full Body')
    await saveSet({ date: '2026-12-10', dayTemplateId: id, ...set }, db)
    expect(await db.workoutSessions.toArray()).toMatchObject([{ dayTemplateId: id, status: 'done' }])
    expect(await db.setLogs.count()).toBe(2)
  })
})

describe('clearRoutine', () => {
  async function prepare() {
    const used = await createCustomExercise(db, { name: 'Usado', muscleGroup: 'Pecho' })
    await createCustomExercise(db, { name: 'Sin usar', muscleGroup: 'Pecho' })
    const id = await templateId('Espalda')
    await db.plannedDays.add({ date: '2026-12-11', dayTemplateId: id })
    await saveSet({ date: '2026-12-10', dayTemplateId: id, ...set, exerciseId: used.id }, db)
    const session = (await db.workoutSessions.toArray())[0]!
    await db.cardioLogs.add({ id: 'c', sessionId: session.id, minutes: 10 })
    return { catalog: await db.exercises.filter((e) => !e.isCustom).count() }
  }
  const routineCounts = () =>
    Promise.all([db.dayTemplates, db.templateExercises, db.weeklySplit, db.trainingBlocks, db.plannedDays].map((t) => t.count()))
  const historyCounts = () => Promise.all([db.workoutSessions, db.setLogs, db.cardioLogs].map((t) => t.count()))
  const custom = async () => (await db.exercises.filter((e) => e.isCustom).toArray()).map((e) => e.name)

  it('conserva el historial, el catálogo, startDate y los propios usados', async () => {
    const { catalog } = await prepare()
    await clearRoutine(db, { history: false })
    expect(await routineCounts()).toEqual([0, 0, 0, 0, 0])
    expect(await historyCounts()).toEqual([1, 1, 1])
    expect(await db.exercises.filter((e) => !e.isCustom).count()).toBe(catalog)
    expect(await custom()).toEqual(['Usado'])
    expect((await db.profile.get('me'))?.startDate).toBe('2026-12-10')
  })

  it('con historial borra también sesiones, series, cardio, startDate y todos los propios', async () => {
    const { catalog } = await prepare()
    await clearRoutine(db, { history: true })
    expect(await routineCounts()).toEqual([0, 0, 0, 0, 0])
    expect(await historyCounts()).toEqual([0, 0, 0])
    expect(await db.exercises.count()).toBe(catalog)
    expect(await custom()).toEqual([])
    expect((await db.profile.get('me'))?.startDate).toBeUndefined()
  })
})
