/**
 * Historial diario de pasos y sueño: funciones puras (agregación, estadísticas, fusión y formato
 * de la copia local). Las horas son locales; los días sin datos son `null`, nunca 0.
 */
import type { DateStr } from '../data/types'
import { addDays, parseDate, todayStr, weekdayOf } from '../lib/dates'
import { lastNightSleep, type SleepNight, type SleepSample } from './logic'

export const HISTORY_VERSION = 1
/** Días que se conservan en el móvil; al pasarse se quitan los más antiguos. */
export const HISTORY_MAX_DAYS = 400

export interface PhaseMinutes {
  deep: number
  rem: number
  light: number
  asleep: number
  awake: number
}

/** Resumen de una noche. Se guarda bajo el día en el que te levantas. */
export interface NightSummary {
  /** Hora de acostarse y de levantarse (milisegundos desde 1970). */
  start: number
  end: number
  minutes: number
  phases: PhaseMinutes
}

export interface DayRecord {
  steps: number | null
  sleep: NightSummary | null
}

export type History = Record<DateStr, DayRecord>

export interface HistoryDay extends DayRecord {
  date: DateStr
}

/** Total de pasos por día local. Los días sin tramos (o a 0) no aparecen: no hay dato. */
export function stepTotals(samples: { startDate: string; value: number }[]): Map<DateStr, number> {
  const totals = new Map<DateStr, number>()
  for (const s of samples) {
    const time = Date.parse(s.startDate)
    if (!Number.isFinite(time) || !Number.isFinite(s.value) || s.value <= 0) continue
    const date = todayStr(new Date(time))
    totals.set(date, (totals.get(date) ?? 0) + s.value)
  }
  for (const [date, n] of totals) totals.set(date, Math.round(n))
  return totals
}

export function summarizeNight(night: SleepNight): NightSummary {
  const phases: PhaseMinutes = { deep: 0, rem: 0, light: 0, asleep: 0, awake: 0 }
  for (const s of night.stages) phases[s.phase] += s.minutes
  return { start: Date.parse(night.start), end: Date.parse(night.end), minutes: night.minutes, phases }
}

/** La noche de cada fecha, con la misma regla que "anoche" en Inicio. */
export function sleepByNight(samples: SleepSample[], dates: DateStr[]): Map<DateStr, NightSummary> {
  const out = new Map<DateStr, NightSummary>()
  for (const date of dates) {
    const night = lastNightSleep(samples, date)
    if (night && night.minutes > 0) out.set(date, summarizeNight(night))
  }
  return out
}

/** Fusiona lecturas nuevas sobre la copia guardada: lo leído manda; lo que no llega se conserva. */
export function mergeHistory(
  cache: History,
  steps: Map<DateStr, number>,
  sleep: Map<DateStr, NightSummary>,
  max = HISTORY_MAX_DAYS,
): History {
  const out: History = { ...cache }
  const day = (date: DateStr) => out[date] ?? { steps: null, sleep: null }
  for (const [date, n] of steps) out[date] = { ...day(date), steps: n }
  for (const [date, night] of sleep) out[date] = { ...day(date), sleep: night }
  return trimHistory(out, max)
}

/** Se queda con los `max` días más recientes. */
export function trimHistory(history: History, max = HISTORY_MAX_DAYS): History {
  const dates = Object.keys(history).sort()
  if (dates.length <= max) return history
  return Object.fromEntries(dates.slice(-max).map((d) => [d, history[d]!]))
}

// Formato guardado: { v: 1, d: { fecha: [pasos, noche] } }, con la noche como
// [inicio (min), fin (min), dormido, profundo, rem, ligero, dormido sin fase, despierto].
type PackedNight = [number, number, number, number, number, number, number, number]
interface Packed {
  v: number
  d: Record<string, [number | null, PackedNight | null]>
}

export function packHistory(history: History): Packed {
  const d: Packed['d'] = {}
  for (const [date, { steps, sleep }] of Object.entries(history)) {
    const p = sleep?.phases
    d[date] = [
      steps,
      sleep && p
        ? [Math.round(sleep.start / 60_000), Math.round(sleep.end / 60_000), sleep.minutes, p.deep, p.rem, p.light, p.asleep, p.awake]
        : null,
    ]
  }
  return { v: HISTORY_VERSION, d }
}

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

/** Lee la copia guardada; lo que no se entienda (otra versión, datos rotos) se descarta. */
export function unpackHistory(raw: unknown): History {
  const packed = raw as Partial<Packed> | null
  if (!packed || packed.v !== HISTORY_VERSION || typeof packed.d !== 'object' || !packed.d) return {}
  const out: History = {}
  for (const [date, entry] of Object.entries(packed.d)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(entry)) continue
    const [steps, n] = entry
    const night = Array.isArray(n) && n.length === 8 && n.every(finite) ? n : null
    out[date] = {
      steps: finite(steps) ? steps : null,
      sleep: night && {
        start: night[0] * 60_000,
        end: night[1] * 60_000,
        minutes: night[2],
        phases: { deep: night[3], rem: night[4], light: night[5], asleep: night[6], awake: night[7] },
      },
    }
  }
  return out
}

export function daysOf(history: History, dates: DateStr[]): HistoryDay[] {
  return dates.map((date) => ({ date, steps: history[date]?.steps ?? null, sleep: history[date]?.sleep ?? null }))
}

/** Media de los valores que hay; `null` si no hay ninguno. */
export function average(values: (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null)
  return known.length === 0 ? null : Math.round(known.reduce((a, b) => a + b, 0) / known.length)
}

/**
 * Días seguidos cumpliendo el objetivo hasta `today`. Hoy solo suma si ya se cumplió (aún no ha
 * terminado, así que no rompe la racha). Un día sin datos sí la rompe.
 */
export function currentStreak(history: History, goal: number, today: DateStr): number {
  const met = (date: DateStr) => (history[date]?.steps ?? -1) >= goal
  let date = met(today) ? today : addDays(today, -1)
  let n = 0
  while (met(date)) {
    n++
    date = addDays(date, -1)
  }
  return n
}

export interface StepsSummary {
  average: number | null
  total: number
  best: { date: DateStr; steps: number } | null
  reached: number
  withData: number
}

export function stepsSummary(days: HistoryDay[], goal: number): StepsSummary {
  const known = days.flatMap((d) => (d.steps === null ? [] : [{ date: d.date, steps: d.steps }]))
  return {
    average: average(known.map((d) => d.steps)),
    total: known.reduce((sum, d) => sum + d.steps, 0),
    best: known.reduce<StepsSummary['best']>((best, d) => (!best || d.steps >= best.steps ? d : best), null),
    reached: known.filter((d) => d.steps >= goal).length,
    withData: known.length,
  }
}

export const minuteOfDay = (time: number) => {
  const d = new Date(time)
  return d.getHours() * 60 + d.getMinutes()
}

/** Media de horas del día (en minutos) sobre la esfera de 24 h: 23:30 y 00:30 dan 00:00. */
export function circularMeanMinutes(minutes: number[]): number | null {
  let x = 0
  let y = 0
  for (const m of minutes) {
    const angle = (m / 1440) * 2 * Math.PI
    x += Math.cos(angle)
    y += Math.sin(angle)
  }
  // Sin datos, o repartidas de forma opuesta: no hay una hora media.
  if (minutes.length === 0 || Math.hypot(x, y) / minutes.length < 1e-6) return null
  return (Math.round((Math.atan2(y, x) / (2 * Math.PI)) * 1440) + 1440) % 1440
}

export interface SleepSummary {
  average: number | null
  longest: { date: DateStr; minutes: number } | null
  shortest: { date: DateStr; minutes: number } | null
  /** Hora media de acostarse y de levantarse, en minutos desde medianoche. */
  bedtime: number | null
  wake: number | null
  /** Medias por noche solo de las noches con fases; `null` si ninguna las tiene. */
  phases: { deep: number; rem: number; light: number } | null
  withData: number
}

export function sleepSummary(days: HistoryDay[]): SleepSummary {
  const nights = days.flatMap((d) => (d.sleep ? [{ date: d.date, ...d.sleep }] : []))
  const staged = nights.filter((n) => n.phases.deep + n.phases.rem + n.phases.light > 0)
  const pick = (better: (a: number, b: number) => boolean) =>
    nights.reduce<SleepSummary['longest']>(
      (best, n) => (!best || better(n.minutes, best.minutes) ? { date: n.date, minutes: n.minutes } : best),
      null,
    )
  return {
    average: average(nights.map((n) => n.minutes)),
    longest: pick((a, b) => a >= b),
    shortest: pick((a, b) => a <= b),
    bedtime: circularMeanMinutes(nights.map((n) => minuteOfDay(n.start))),
    wake: circularMeanMinutes(nights.map((n) => minuteOfDay(n.end))),
    phases: staged.length
      ? {
          deep: average(staged.map((n) => n.phases.deep))!,
          rem: average(staged.map((n) => n.phases.rem))!,
          light: average(staged.map((n) => n.phases.light))!,
        }
      : null,
    withData: nights.length,
  }
}

/** Trozos de 7 días contados desde el final (el primero puede quedar incompleto). */
export function weekChunks<T>(days: T[]): T[][] {
  const out: T[][] = []
  for (let end = days.length; end > 0; end -= 7) out.unshift(days.slice(Math.max(0, end - 7), end))
  return out
}

const WEEKDAYS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** "29 dic" */
export function dayMonth(date: DateStr): string {
  const { month, day } = parseDate(date)
  return `${day} ${MONTHS[month - 1]}`
}

/** "Mar 29 dic" */
export function dayName(date: DateStr): string {
  const w = WEEKDAYS[weekdayOf(date) - 1]!
  return `${w[0]!.toUpperCase()}${w.slice(1)} ${dayMonth(date)}`
}

/** Las noches se nombran por el día en que empiezan: la guardada el lunes es la "Noche del dom". */
export function nightName(wakeDate: DateStr): string {
  const date = addDays(wakeDate, -1)
  return `Noche del ${WEEKDAYS[weekdayOf(date) - 1]} ${dayMonth(date)}`
}

/** 1420 → "23:40". */
export function formatClock(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}
