import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { RodGymDB } from '../../data/db'
import { addWater, changeAligner, deleteMedication, removeWater, saveMedication, saveWaterSettings, setDoseTaken } from './healthRepo'

let db: RodGymDB
beforeEach(async () => {
  db = new RodGymDB(`t-${Math.random()}`)
  await db.open()
})

const base = { name: ' Ibuprofeno ', dose: '1', shape: 'round', color: 'red', times: ['21:00', '08:00', '08:00', ''], days: [3, 1], active: true } as const
const draft = () => ({ ...base, times: [...base.times], days: [...base.days] })

describe('agua', () => {
  it('apunta, deshace y guarda ajustes sin pisar el perfil', async () => {
    const log = await addWater(db, 250, new Date(2026, 11, 9, 23, 30))
    expect(log).toMatchObject({ date: '2026-12-09', ml: 250 })
    await removeWater(db, log.id)
    expect(await db.waterLogs.count()).toBe(0)
    await db.profile.put({ id: 'me', units: 'kg', goal: 'muscle' })
    await saveWaterSettings(db, { waterGoalMl: 3000 })
    expect(await db.profile.get('me')).toMatchObject({ goal: 'muscle', waterGoalMl: 3000 })
  })
})

describe('medicación', () => {
  it('normaliza y valida', async () => {
    const id = await saveMedication(db, draft())
    expect(await db.medications.get(id)).toMatchObject({ name: 'Ibuprofeno', times: ['08:00', '21:00'], days: [1, 3] })
    await expect(saveMedication(db, { ...draft(), name: '  ' })).rejects.toThrow('nombre')
    await expect(saveMedication(db, { ...draft(), times: [] })).rejects.toThrow('hora')
    await expect(saveMedication(db, { ...draft(), days: [] })).rejects.toThrow('día')
  })
  it('marca, desmarca, borra y no crea tomas de algo borrado', async () => {
    const id = await saveMedication(db, draft())
    await setDoseTaken(db, id, '2026-12-09', '08:00', true)
    await setDoseTaken(db, id, '2026-12-09', '08:00', true)
    expect(await db.medicationDoses.count()).toBe(1)
    await setDoseTaken(db, id, '2026-12-09', '08:00', false)
    expect(await db.medicationDoses.count()).toBe(0)
    await setDoseTaken(db, id, '2026-12-09', '08:00', true)
    await deleteMedication(db, id)
    expect([await db.medications.count(), await db.medicationDoses.count()]).toEqual([0, 0])
    await setDoseTaken(db, id, '2026-12-09', '21:00', true)
    expect(await db.medicationDoses.count()).toBe(0)
  })
})

describe('aparato dental', () => {
  const dental = () => ({ ...draft(), kind: 'dental' as const, shape: 'aligner' as const, timeActions: { '08:00': 'remove' as const, '12:00': 'remove' as const } })
  const alignerChange = { everyDays: 14, since: '2026-12-09', current: 5, total: 20 }

  it('guarda una acción por hora y el cambio de férula', async () => {
    const id = await saveMedication(db, { ...dental(), alignerChange })
    expect(await db.medications.get(id)).toMatchObject({ kind: 'dental', timeActions: { '08:00': 'remove', '21:00': 'put' }, alignerChange })
    expect(Object.keys((await db.medications.get(id))!.timeActions!)).toEqual(['08:00', '21:00'])
    await changeAligner(db, id, { ...alignerChange, current: 6 })
    expect((await db.medications.get(id))?.alignerChange?.current).toBe(6)
  })
  it('valida el cambio de férula', async () => {
    const save = (patch: object) => saveMedication(db, { ...dental(), alignerChange: { ...alignerChange, ...patch } })
    await expect(save({ everyDays: 0 })).rejects.toThrow('días')
    await expect(save({ current: 21 })).rejects.toThrow('total')
    await expect(save({ since: '' })).rejects.toThrow('fecha')
  })
  it('una medicación no guarda campos del aparato', async () => {
    const id = await saveMedication(db, { ...draft(), alignerChange, timeActions: { '08:00': 'put' } })
    const saved = (await db.medications.get(id))!
    expect(['kind', 'timeActions', 'alignerChange'].filter((k) => k in saved)).toEqual([])
  })
})
