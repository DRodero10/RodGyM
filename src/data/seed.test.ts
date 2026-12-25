import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { CATALOG, ensureCatalog } from './catalog'
import { RodGymDB } from './db'
import { loadExampleRoutine, mondayOf } from './seed'

let db: RodGymDB
beforeEach(async () => {
  db = new RodGymDB(`t-${Math.random()}`)
  await db.open()
})

describe('catálogo', () => {
  it('ids únicos y ensureCatalog idempotente', async () => {
    expect(new Set(CATALOG.map((e) => e.id)).size).toBe(CATALOG.length)
    expect(CATALOG.length).toBeGreaterThanOrEqual(60)
    await ensureCatalog(db)
    expect(await ensureCatalog(db)).toBe(0)
    expect(await db.exercises.count()).toBe(CATALOG.length)
  })
})

describe('unit y order', () => {
  it('ensureCatalog actualiza unit de existentes sin tocar custom', async () => {
    await ensureCatalog(db)
    const { unit: _u, ...plancha } = (await db.exercises.get('plancha'))!
    await db.exercises.put(plancha)
    await db.exercises.put({ id: 'custom-x', name: 'X', muscleGroup: 'Abdomen', isCustom: true })
    await ensureCatalog(db)
    expect((await db.exercises.get('plancha'))!.unit).toBe('seconds')
    expect((await db.exercises.get('custom-x'))!.unit).toBeUndefined()
  })
  it('seed asigna order 0..n', async () => {
    await loadExampleRoutine(db, '2026-12-10')
    const orders = (await db.dayTemplates.toArray()).map((t) => t.order).sort()
    expect(orders).toEqual([0, 1, 2, 3])
  })
})

describe('loadExampleRoutine', () => {
  it('crea plantillas, split y bloque coherentes', async () => {
    await loadExampleRoutine(db, '2026-12-10') // jueves
    expect(await db.dayTemplates.count()).toBe(4)
    expect(await db.weeklySplit.count()).toBe(7)
    const [block] = await db.trainingBlocks.toArray()
    expect(block!.startDate).toBe('2026-12-07')
    expect(block!.weeks.map((w) => w.label)).toEqual(['Base', 'Sube un poco', 'Aprieta', 'Descarga'])
    const exIds = new Set(await db.exercises.toCollection().primaryKeys())
    const tes = await db.templateExercises.toArray()
    expect(tes.every((t) => exIds.has(t.exerciseId))).toBe(true)
    const pierna = (await db.dayTemplates.toArray()).find((t) => t.name === 'Pierna + ABS')!
    const first = tes.filter((t) => t.dayTemplateId === pierna.id).sort((a, b) => a.order - b.order)[0]!
    expect(first.exerciseId).toBe('sentadilla-hack-squat')
    expect(first.sets).toBe(4)
  })
  it('recargar tras borrar todos los días no duplica el bloque', async () => {
    await loadExampleRoutine(db, '2026-12-10')
    await db.dayTemplates.clear()
    await db.templateExercises.clear()
    await loadExampleRoutine(db, '2026-12-11')
    expect(await db.trainingBlocks.count()).toBe(1)
    await db.dayTemplates.clear()
    await loadExampleRoutine(db, '2027-03-10') // el bloque ya pasó: se crea otro
    const names = (await db.trainingBlocks.orderBy('startDate').toArray()).map((b) => b.name)
    expect(names).toEqual(['Bloque 1', 'Bloque 2'])
  })
  it('mondayOf', () => {
    expect(mondayOf('2026-12-13')).toBe('2026-12-07')
    expect(mondayOf('2026-12-07')).toBe('2026-12-07')
  })
})
