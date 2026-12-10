import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { RodGymDB } from './db'
import { ensureStartDate } from './profile'

let db: RodGymDB
beforeEach(async () => {
  db = new RodGymDB(`t-${Math.random()}`)
  await db.open()
})

describe('ensureStartDate', () => {
  it('crea el perfil con hoy si no hay nada', async () => {
    expect(await ensureStartDate(db, '2026-12-10')).toBe('2026-12-10')
    expect((await db.profile.get('me'))!.startDate).toBe('2026-12-10')
  })
  it('no sobrescribe un valor existente y conserva el resto del perfil', async () => {
    await db.profile.put({ id: 'me', units: 'kg', goal: 'muscle', startDate: '2026-11-01' })
    expect(await ensureStartDate(db, '2026-12-10')).toBe('2026-11-01')
    const p = (await db.profile.get('me'))!
    expect(p.startDate).toBe('2026-11-01')
    expect(p.goal).toBe('muscle')
  })
  it('usa la primera sesión si es anterior a hoy', async () => {
    await db.workoutSessions.bulkAdd([
      { id: 'a', date: '2026-12-05', dayTemplateId: null, status: 'done' },
      { id: 'b', date: '2026-12-03', dayTemplateId: null, status: 'done' },
    ])
    expect(await ensureStartDate(db, '2026-12-10')).toBe('2026-12-03')
  })
})
