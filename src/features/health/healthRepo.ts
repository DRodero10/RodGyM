/** Escrituras de agua y pastillas. */
import { newId, type RodGymDB } from '../../data/db'
import type { DateStr, Medication, Profile, WaterLog } from '../../data/types'
import { todayStr } from '../../lib/dates'
import { doseId, isTime } from '../../lib/reminders'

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

export async function saveMedication(db: RodGymDB, medication: Omit<Medication, 'id'> & { id?: string }): Promise<string> {
  const name = medication.name.trim()
  const times = [...new Set(medication.times.filter(isTime))].sort()
  if (!name) throw new Error('Escribe el nombre')
  if (times.length === 0) throw new Error('Añade al menos una hora')
  if (medication.days.length === 0) throw new Error('Elige al menos un día')
  const id = medication.id ?? newId()
  await db.medications.put({
    ...medication,
    id,
    name,
    times,
    dose: medication.dose.trim(),
    notes: medication.notes?.trim() || undefined,
    days: [...medication.days].sort(),
  })
  return id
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
