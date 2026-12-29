import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { RodGymDB } from '../../data/db'
import { addWater, deleteMedication, removeWater, saveMedication, saveWaterSettings, setDoseTaken } from './healthRepo'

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
