/** Escrituras de agua, pastillas y aparato dental. */
import { newId, type RodGymDB } from '../../data/db'
import type { AlignerChange, DateStr, Medication, Profile, WaterLog } from '../../data/types'
import { todayStr } from '../../lib/dates'
import { dentalAction, doseId, isDental, isTime } from '../../lib/reminders'

export async function addWater(db: RodGymDB, ml: number, now = new Date()): Promise<WaterLog> {
  const log = { id: newId(), date: todayStr(now), at: now.toISOString(), ml: Math.round(ml) }
  await db.waterLogs.add(log)
  return log
}

export const removeWater = (db: RodGymDB, id: string) => db.waterLogs.delete(id)

export type WaterPatch = Partial<
  Pick<Profile, 'waterGoalMl' | 'waterGlassMl' | 'waterBottleMl' | 'waterReminders' | 'waterIntervalMin' | 'waterFrom' | 'waterTo'>
>

export function saveWaterSettings(db: RodGymDB, patch: WaterPatch): Promise<void> {
  return db.transaction('rw', db.profile, async () => {
    const profile = await db.profile.get('me')
    await db.profile.put({ ...(profile ?? { id: 'me', units: 'kg' as const }), ...patch })
  })
}

const positiveInt = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max

export function checkAligner({ everyDays, since, current, total }: AlignerChange): AlignerChange {
  if (!positiveInt(everyDays, 90)) throw new Error('Los días entre férulas van de 1 a 90')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) throw new Error('Pon la fecha de la férula actual')
  if (current !== undefined && !positiveInt(current, 200)) throw new Error('El número de férula va de 1 a 200')
  if (total !== undefined && !positiveInt(total, 200)) throw new Error('El total de férulas va de 1 a 200')
  if (current !== undefined && total !== undefined && current > total) throw new Error('La férula actual no puede pasar del total')
  return { everyDays, since, current, total }
}

export async function saveMedication(db: RodGymDB, medication: Omit<Medication, 'id'> & { id?: string }): Promise<string> {
  const name = medication.name.trim()
  const times = [...new Set(medication.times.filter(isTime))].sort()
  if (!name) throw new Error('Escribe el nombre')
  if (times.length === 0) throw new Error('Añade al menos una hora')
  if (medication.days.length === 0) throw new Error('Elige al menos un día')
  const id = medication.id ?? newId()
  const { kind, timeActions, alignerChange, ...rest } = medication
  // Los campos del aparato solo se guardan en un aparato: una medicación queda como siempre.
  const dental: Pick<Medication, 'kind' | 'timeActions' | 'alignerChange'> = isDental({ ...medication, id })
    ? {
        kind: 'dental',
        timeActions: Object.fromEntries(times.map((t) => [t, dentalAction({ ...medication, id }, t)])),
        ...(alignerChange && { alignerChange: checkAligner(alignerChange) }),
      }
    : {}
  await db.medications.put({
    ...rest,
    ...dental,
    id,
    name,
    times,
    dose: medication.dose.trim(),
    notes: medication.notes?.trim() || undefined,
    days: [...medication.days].sort(),
  })
  return id
}

/** Guarda la férula actual (al cambiarla, o al deshacer el cambio). */
export async function changeAligner(db: RodGymDB, id: string, alignerChange: AlignerChange): Promise<void> {
  await db.medications.update(id, { alignerChange })
}

export function deleteMedication(db: RodGymDB, id: string): Promise<void> {
  return db.transaction('rw', [db.medications, db.medicationDoses], async () => {
    await db.medicationDoses.where('medicationId').equals(id).delete()
    await db.medications.delete(id)
  })
}

/** Marca (o desmarca) una toma. Ignora las de medicamentos que ya no existen. */
export function setDoseTaken(
  db: RodGymDB,
  medicationId: string,
  date: DateStr,
  time: string,
  taken: boolean,
  now = new Date(),
): Promise<void> {
  return db.transaction('rw', [db.medications, db.medicationDoses], async () => {
    const id = doseId(medicationId, date, time)
    if (!taken) return void (await db.medicationDoses.delete(id))
    if (!(await db.medications.get(medicationId))) return
    await db.medicationDoses.put({ id, medicationId, date, time, takenAt: now.toISOString() })
  })
}
