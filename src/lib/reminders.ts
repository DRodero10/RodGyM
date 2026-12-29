/** Cálculo puro de los avisos de agua, pastillas y aparato dental. Sin base de datos, DOM ni Capacitor. */
import type { AlignerChange, DateStr, DentalAction, Medication, MedicationDose, Profile } from '../data/types'
import { addDays, diffDays, todayStr, weekdayOf } from './dates'

export const WATER_DEFAULTS = {
  goalMl: 2000,
  glassMl: 250,
  bottleMl: 500,
  reminders: false,
  intervalMin: 90,
  from: '09:00',
  to: '22:00',
}
export type WaterSettings = typeof WATER_DEFAULTS
export const WATER_INTERVALS = [30, 45, 60, 90, 120, 180] as const

/** Los avisos de agua se programan para las próximas 48 h, como mucho 48. */
export const WATER_HORIZON_H = 48
export const WATER_LIMIT = 48
/** Las tomas, para 7 días; con el agua queda por debajo de las 500 alarmas que admite Android. */
export const DOSE_DAYS = 7
export const DOSE_LIMIT = 400
/** Un aviso de cambio de férula por aparato. */
export const ALIGNER_LIMIT = 20
export const ALIGNER_TIME = '09:00'
export const ALIGNER_DEFAULT_DAYS = 14

/** Cada tipo de aviso tiene su rango de ids: así se cancela uno sin tocar los otros. */
export const ID_RANGES = {
  water: [1_000_000_000, 1_100_000_000],
  meds: [1_100_000_000, 2_100_000_000],
  aligner: [2_100_000_000, 2_147_000_000],
} as const
export type ReminderGroup = keyof typeof ID_RANGES

export const DOSE_ACTION_TYPE = 'dosis'
/** Botón "Hecho" de los avisos del aparato dental. */
export const DENTAL_ACTION_TYPE = 'aparato'

export const DENTAL_TEXT: Record<DentalAction, string> = { put: 'Ponte el aparato', remove: 'Quítate el aparato' }

export const isDental = (medication: Medication): boolean => medication.kind === 'dental'
export const dentalAction = (medication: Medication, time: string): DentalAction => medication.timeActions?.[time] ?? 'put'

export interface Reminder {
  id: number
  at: Date
  title: string
  body: string
  actionTypeId?: string
  extra: Record<string, string>
}

export const isTime = (value: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

/** Fecha y hora locales. */
export function atTime(date: DateStr, time: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  return new Date(y!, m! - 1, d!, h!, min!)
}

export function waterSettings(profile: Profile | undefined): WaterSettings {
  const d = WATER_DEFAULTS
  const positive = (n: number | undefined, fallback: number) => (n !== undefined && Number.isFinite(n) && n > 0 ? n : fallback)
  const time = (t: string | undefined, fallback: string) => (t !== undefined && isTime(t) ? t : fallback)
  return {
    goalMl: positive(profile?.waterGoalMl, d.goalMl),
    glassMl: positive(profile?.waterGlassMl, d.glassMl),
    bottleMl: positive(profile?.waterBottleMl, d.bottleMl),
    reminders: profile?.waterReminders ?? d.reminders,
    intervalMin: positive(profile?.waterIntervalMin, d.intervalMin),
    from: time(profile?.waterFrom, d.from),
    to: time(profile?.waterTo, d.to),
  }
}

/** "1250" → "1.250" (es-ES no separa los millares de cuatro cifras). */
export const formatMl = (ml: number): string => String(Math.round(ml)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

export interface WaterState {
  now: Date
  settings: WaterSettings
  /** Momento del último trago, o null. */
  lastDrink: Date | null
  /** Bebido en la fecha de hoy. */
  todayMl: number
}

/**
 * Próximos avisos de agua. En cada franja diaria van cada `intervalMin` desde su inicio, o desde el
 * último trago si el siguiente cae después. Si hoy ya se cumplió el objetivo, hoy no hay más.
 * Una franja cuyo fin no es posterior al inicio cruza la medianoche.
 */
export function waterReminderTimes({ now, settings, lastDrink, todayMl }: WaterState, limit = WATER_LIMIT): Date[] {
  if (!settings.reminders) return []
  const step = Math.max(15, settings.intervalMin) * 60_000
  const today = todayStr(now)
  const done = todayMl >= settings.goalMl
  const horizon = now.getTime() + WATER_HORIZON_H * 3_600_000
  const crosses = settings.to <= settings.from
  const out: Date[] = []
  // Desde ayer: su franja puede seguir abierta pasada la medianoche.
  for (let i = -1; i <= 3; i++) {
    const day = addDays(today, i)
    const start = atTime(day, settings.from).getTime()
    const end = atTime(crosses ? addDays(day, 1) : day, settings.to).getTime()
    const afterDrink = lastDrink ? lastDrink.getTime() + step : 0
    for (let t = Math.max(start, afterDrink); t <= end; t += step) {
      if (t <= now.getTime() || t > horizon) continue
      if (done && todayStr(new Date(t)) === today) continue
      // Franjas contiguas (24 h) podrían repetir un momento.
      if (out.length > 0 && t <= out[out.length - 1]!.getTime()) continue
      out.push(new Date(t))
    }
  }
  return out.slice(0, limit)
}

export function waterReminders(state: WaterState): Reminder[] {
  const [base, end] = ID_RANGES.water
  return waterReminderTimes(state).map((at) => ({
    // Id estable según el minuto del aviso.
    id: base + (Math.floor(at.getTime() / 60_000) % (end - base)),
    at,
    title: 'Hora de beber agua 💧',
    body: 'Un vaso ahora y sigues bien hidratado.',
    extra: { kind: 'water' },
  }))
}

export const doseId = (medicationId: string, date: DateStr, time: string): string => `${medicationId}|${date}|${time}`

export interface Dose {
  id: string
  medication: Medication
  date: DateStr
  time: string
  log?: MedicationDose
}

/** Tomas de una fecha, ordenadas por hora. */
export function dosesOn(date: DateStr, medications: readonly Medication[], logs: readonly MedicationDose[]): Dose[] {
  const byId = new Map(logs.map((l) => [l.id, l]))
  const weekday = weekdayOf(date)
  return medications
    .filter((m) => m.active && m.days.includes(weekday))
    .flatMap((medication) =>
      medication.times.filter(isTime).map((time) => {
        const id = doseId(medication.id, date, time)
        return { id, medication, date, time, log: byId.get(id) }
      }),
    )
    .sort((a, b) => a.time.localeCompare(b.time) || a.medication.name.localeCompare(b.medication.name, 'es'))
}

export type DoseStatus = 'taken' | 'skipped' | 'late' | 'pending'

export function doseStatus(dose: Dose, now: Date): DoseStatus {
  if (dose.log?.takenAt) return 'taken'
  if (dose.log?.skipped) return 'skipped'
  return atTime(dose.date, dose.time).getTime() < now.getTime() ? 'late' : 'pending'
}

/** FNV-1a dentro del rango del grupo. */
function stableId(id: string, group: ReminderGroup): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193)
  const [base, end] = ID_RANGES[group]
  return base + ((hash >>> 0) % (end - base))
}

/** Id de notificación estable de una toma. */
export const doseNotificationId = (id: string): number => stableId(id, 'meds')

/** Avisos de las tomas sin marcar de los próximos `DOSE_DAYS` días (hoy incluido). */
export function doseReminders(
  now: Date,
  medications: readonly Medication[],
  logs: readonly MedicationDose[],
  limit = DOSE_LIMIT,
): Reminder[] {
  const today = todayStr(now)
  return Array.from({ length: DOSE_DAYS }, (_, i) => addDays(today, i))
    .flatMap((date) => dosesOn(date, medications, logs))
    .filter((d) => !d.log?.takenAt && !d.log?.skipped && atTime(d.date, d.time).getTime() > now.getTime())
    .slice(0, limit)
    .map((d) => {
      const dental = isDental(d.medication)
      return {
        id: doseNotificationId(d.id),
        at: atTime(d.date, d.time),
        title: dental
          ? `🦷 ${DENTAL_TEXT[dentalAction(d.medication, d.time)]}`
          : `💊 Toca tomar: ${d.medication.name}`,
        body: dental ? d.medication.name : d.medication.dose || `Toma de las ${d.time}`,
        actionTypeId: dental ? DENTAL_ACTION_TYPE : DOSE_ACTION_TYPE,
        extra: { kind: 'dose', medicationId: d.medication.id, date: d.date, time: d.time },
      }
    })
}

export const nextAlignerChange = (change: AlignerChange): DateStr => addDays(change.since, change.everyDays)

/** Con la última férula puesta ya no hay más cambios. */
export const isLastAligner = ({ current, total }: AlignerChange): boolean =>
  current !== undefined && total !== undefined && current >= total

/** La siguiente férula, puesta `today`. */
export function advanceAligner(change: AlignerChange, today: DateStr): AlignerChange {
  if (isLastAligner(change)) return change
  return { ...change, since: today, current: change.current === undefined ? undefined : change.current + 1 }
}

/** "Férula 5 de 20 · cambio en 3 días". */
export function alignerSummary(change: AlignerChange, today: DateStr): string {
  const { current, total } = change
  const name = current === undefined ? 'Férula' : `Férula ${current}${total === undefined ? '' : ` de ${total}`}`
  if (isLastAligner(change)) return `${name} · es la última`
  const days = diffDays(today, nextAlignerChange(change))
  if (days > 1) return `${name} · cambio en ${days} días`
  if (days === 1) return `${name} · cambio mañana`
  if (days === 0) return `${name} · hoy toca cambiar`
  return `${name} · cambio pendiente desde hace ${-days} ${days === -1 ? 'día' : 'días'}`
}

export const alignerNotificationId = (medicationId: string): number => stableId(medicationId, 'aligner')

/** El próximo cambio de férula de cada aparato activo, a las 09:00, si aún no ha pasado. */
export function alignerReminders(now: Date, medications: readonly Medication[]): Reminder[] {
  return medications
    .flatMap((medication) => {
      const change = medication.alignerChange
      if (!medication.active || !isDental(medication) || !change || isLastAligner(change)) return []
      const at = atTime(nextAlignerChange(change), ALIGNER_TIME)
      if (at.getTime() <= now.getTime()) return []
      return [
        {
          id: alignerNotificationId(medication.id),
          at,
          title:
            change.current === undefined ? '🦷 Toca cambiar de férula' : `🦷 Toca cambiar a la férula ${change.current + 1}`,
          body: medication.name,
          extra: { kind: 'aligner', medicationId: medication.id },
        },
      ]
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, ALIGNER_LIMIT)
}
