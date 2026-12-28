import type { RodGymDB } from './db'
import type { DateStr, Profile } from './types'

export const DEFAULT_REPS = 10
export const MIN_REPS = 1
export const MAX_REPS = 100

/** Ajuste "Repeticiones por defecto"; 10 si falta o no es un entero entre 1 y 100. */
export function defaultRepsOf(profile: Profile | undefined): number {
  const n = profile?.defaultReps
  return n !== undefined && Number.isInteger(n) && n >= MIN_REPS && n <= MAX_REPS ? n : DEFAULT_REPS
}

/**
 * Cambia el ajuste a partir del valor guardado (dentro de la transacción, para que un − / +
 * justo después de escribir un número no parta del valor anterior). Devuelve el nuevo valor.
 */
export async function updateDefaultReps(db: RodGymDB, change: (current: number) => number): Promise<number> {
  return db.transaction('rw', db.profile, async () => {
    const profile = await db.profile.get('me')
    const n = Math.min(MAX_REPS, Math.max(MIN_REPS, Math.round(change(defaultRepsOf(profile)))))
    await db.profile.put({ ...(profile ?? { id: 'me', units: 'kg' as const }), defaultReps: n })
    return n
  })
}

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
