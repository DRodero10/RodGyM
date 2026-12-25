import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { RodGymDB } from '../../data/db'
import { loadExampleRoutine } from '../../data/seed'
import {
  addTemplateExercise,
  createDayTemplate,
  currentBlock,
  isDayNameTaken,
  moveInGroup,
  updateDayTemplate,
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
    const t = (await db.dayTemplates.toArray()).find((x) => x.name === 'Pecho + run')!
    const before = await listTemplateExercises(db, t.id)
    const added = await addTemplateExercise(db, t.id, 'plancha')
    expect(added.order).toBe(before.length)
    await moveTemplateExercise(db, added.id, -1) // único de su grupo: no se mueve
    expect((await listTemplateExercises(db, t.id))[before.length]!.id).toBe(added.id)
    await removeTemplateExercise(db, added.id)
    const second = before[1]!
    await moveTemplateExercise(db, second.id, -1) // Press inclinado sube sobre Press banca
    let rows = await listTemplateExercises(db, t.id)
    expect(rows[0]!.id).toBe(second.id)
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

describe('mover dentro del grupo visible', () => {
  const rows = [
    { id: 'p1', muscleGroup: 'Pecho' },
    { id: 'h1', muscleGroup: 'Hombro' },
    { id: 'p2', muscleGroup: 'Pecho' },
    { id: 't1', muscleGroup: 'Tríceps' },
  ]
  const ids = (l: { id: string }[]) => l.map((x) => x.id)
  it('salta los otros grupos', () => {
    expect(ids(moveInGroup(rows, 'p2', -1))).toEqual(['p2', 'h1', 'p1', 't1'])
    expect(ids(moveInGroup(rows, 'p1', 1))).toEqual(['p2', 'h1', 'p1', 't1'])
  })
  it('no hace nada en los extremos del grupo', () => {
    expect(moveInGroup(rows, 'p1', -1)).toEqual(rows)
    expect(moveInGroup(rows, 'p2', 1)).toEqual(rows)
    expect(moveInGroup(rows, 'h1', 1)).toEqual(rows)
    expect(moveInGroup(rows, 'nada', 1)).toEqual(rows)
  })
  it('conserva el orden de los grupos', () => {
    expect(groupByMuscle(moveInGroup(rows, 'p2', -1)).map(([g]) => g)).toEqual(['Pecho', 'Hombro', 'Tríceps'])
  })
})

describe('nombres de día', () => {
  it('no permite repetidos sin distinguir mayúsculas ni tildes', async () => {
    const t = await createDayTemplate(db, 'Glúteo')
    await expect(createDayTemplate(db, '  gluteo ')).rejects.toThrow('Ya hay un día')
    const other = await createDayTemplate(db, '')
    expect((await createDayTemplate(db, '')).name).toBe(`${other.name} (2)`)
    await expect(updateDayTemplate(db, other.id, { name: 'GLÚTEO' })).rejects.toThrow('Ya hay un día')
    await updateDayTemplate(db, t.id, { name: 'GLÚTEO' }) // renombrarse a sí mismo vale
    expect(isDayNameTaken(await db.dayTemplates.toArray(), 'glúteo', t.id)).toBe(false)
  })
  it('recorta a 60 caracteres', async () => {
    expect((await createDayTemplate(db, 'x'.repeat(90))).name).toHaveLength(60)
    const ex = await createCustomExercise(db, { name: 'n'.repeat(90), variant: 'v'.repeat(90), muscleGroup: 'Pecho' })
    expect([ex.name.length, ex.variant!.length]).toEqual([60, 60])
  })
})

describe('bloques', () => {
  it('no duplica fecha de inicio y numera con el máximo + 1', async () => {
    const [first] = await db.trainingBlocks.toArray()
    await expect(createBlock(db, first!.startDate)).rejects.toThrow('Ya hay un bloque')
    const b2 = await createBlock(db, '2027-01-04')
    const b3 = await createBlock(db, '2027-02-01')
    await db.trainingBlocks.delete(b2.id)
    expect((await createBlock(db, '2027-03-01')).name).toBe('Bloque 4')
    expect(b3.name).toBe('Bloque 3')
  })
  it('currentBlock elige el de inicio más reciente que cubre hoy', async () => {
    await createBlock(db, '2026-12-09')
    await createBlock(db, '2027-06-07')
    const all = await db.trainingBlocks.toArray()
    expect(currentBlock(all, '2026-12-10')!.startDate).toBe('2026-12-09')
    expect(currentBlock(all, '2027-03-01')).toBeUndefined()
  })
})
