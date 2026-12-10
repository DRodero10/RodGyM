import type { RodGymDB } from './db'
import type { DateStr } from './types'

/**
 * Fija `profile.startDate` si aún no existe (nunca la sobrescribe).
 * Valor: la menor entre `today` y la fecha de la primera sesión registrada (p. ej. importada).
 * Crea el perfil 'me' si no existía.
 */
export async function ensureStartDate(db: RodGymDB, today: DateStr): Promise<DateStr> {
  return db.transaction('rw', [db.profile, db.workoutSessions], async () => {
    const profile = await db.profile.get('me')
    if (profile?.startDate) return profile.startDate
    const first = await db.workoutSessions.orderBy('date').first()
    const startDate = first && first.date < today ? first.date : today
    await db.profile.put({ ...(profile ?? { id: 'me', units: 'kg' as const }), startDate })
    return startDate
  })
}
