import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { RodGymDB } from '../../data/db'
import { loadExampleRoutine } from '../../data/seed'
import {
  addTemplateExercise,
  createBlock,
  createCustomExercise,
  cycleBlockIntensity,
  deleteDayTemplate,
  groupByMuscle,
  listTemplateExercises,
  moveItem,
  moveTemplateExercise,
  nextIntensity,
  removeTemplateExercise,
} from './routineData'

let db: RodGymDB
beforeEach(async () => {
  db = new RodGymDB(`t-${Math.random()}`)
  await db.open()
  await loadExampleRoutine(db, '2026-12-10')
})

describe('funciones puras', () => {
  it('moveItem', () => {
    expect(moveItem([1, 2, 3], 1, -1)).toEqual([2, 1, 3])
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
    expect(moveItem([1, 2, 3], 2, 1)).toEqual([1, 2, 3])
  })
  it('nextIntensity rota', () => {
    expect(nextIntensity('heavy')).toBe('moderate')
    expect(nextIntensity('moderate')).toBe('light')
    expect(nextIntensity('light')).toBe('heavy')
    expect(nextIntensity(undefined)).toBe('light')
  })
  it('groupByMuscle', () => {
    const g = groupByMuscle([{ muscleGroup: 'A' }, { muscleGroup: 'B' }, { muscleGroup: 'A' }])
    expect(g.map(([k, v]) => [k, v.length])).toEqual([['A', 2], ['B', 1]])
  })
})

describe('datos', () => {
  it('borrar tipo de día en cascada', async () => {
    const t = (await db.dayTemplates.toArray()).find((x) => x.name === 'Espalda')!
    await deleteDayTemplate(db, t.id)
    expect(await db.dayTemplates.get(t.id)).toBeUndefined()
    expect(await db.templateExercises.where('dayTemplateId').equals(t.id).count()).toBe(0)
    const split = await db.weeklySplit.toArray()
    expect(split.find((s) => s.weekday === 2)!.dayTemplateId).toBeNull()
    expect(split.find((s) => s.weekday === 6)!.dayTemplateId).toBeNull()
    expect(split.find((s) => s.weekday === 1)!.dayTemplateId).not.toBeNull()
  })
  it('añadir, mover y quitar mantienen el orden contiguo', async () => {
    const t = (await db.dayTemplates.toArray())[0]!
    const before = await listTemplateExercises(db, t.id)
    const added = await addTemplateExercise(db, t.id, 'plancha')
    expect(added.order).toBe(before.length)
    await moveTemplateExercise(db, added.id, -1)
    let rows = await listTemplateExercises(db, t.id)
    expect(rows[before.length - 1]!.id).toBe(added.id)
    await removeTemplateExercise(db, rows[0]!.id)
    rows = await listTemplateExercises(db, t.id)
    expect(rows.map((r) => r.order)).toEqual(rows.map((_, i) => i))
  })
  it('ejercicio propio y bloque', async () => {
    const ex = await createCustomExercise(db, { name: 'Mi press', muscleGroup: 'Pecho' })
    expect(ex.isCustom).toBe(true)
    expect(await db.exercises.get(ex.id)).toBeDefined()
    const [b] = await db.trainingBlocks.toArray()
    await cycleBlockIntensity(db, b!.id, 0, 1)
    expect((await db.trainingBlocks.get(b!.id))!.weeks[0]!.intensityPattern[1]).toBe('moderate')
    const nb = await createBlock(db, '2027-01-04')
    expect(nb.weeks).toHaveLength(4)
  })
})
