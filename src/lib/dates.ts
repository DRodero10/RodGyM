import type { DateStr, Weekday } from '../data/types'

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

const pad = (n: number, w = 2) => String(n).padStart(w, '0')
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function parseDate(fecha: DateStr): { year: number; month: number; day: number } {
  const [y, m, d] = fecha.split('-').map(Number)
  return { year: y!, month: m!, day: d! }
}

export function makeDate(year: number, month: number, day: number): DateStr {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`
}

/** Fecha local de hoy (o de `now`) como YYYY-MM-DD. */
export function todayStr(now: Date = new Date()): DateStr {
  return makeDate(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

/** Número de días del mes (month: 1-12). */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** Todas las fechas del mes (month: 1-12). */
export function monthDays(year: number, month: number): DateStr[] {
  return Array.from({ length: daysInMonth(year, month) }, (_, i) => makeDate(year, month, i + 1))
}

/** Día de la semana: 1 = lunes ... 7 = domingo. */
export function weekdayOf(fecha: DateStr): Weekday {
  const { year, month, day } = parseDate(fecha)
  const js = new Date(Date.UTC(year, month - 1, day)).getUTCDay() // 0 = domingo
  return (js === 0 ? 7 : js) as Weekday
}

/** Suma (o resta, con negativos) días a una fecha. */
export function addDays(fecha: DateStr, n: number): DateStr {
  const { year, month, day } = parseDate(fecha)
  const d = new Date(Date.UTC(year, month - 1, day + n))
  return makeDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}

/** Diferencia en días: b - a. */
export function diffDays(a: DateStr, b: DateStr): number {
  const pa = parseDate(a)
  const pb = parseDate(b)
  return Math.round(
    (Date.UTC(pb.year, pb.month - 1, pb.day) - Date.UTC(pa.year, pa.month - 1, pa.day)) / 86_400_000,
  )
}

/** "Miércoles 9 de diciembre" */
export function formatLong(fecha: DateStr): string {
  const { month, day } = parseDate(fecha)
  return `${cap(DIAS[weekdayOf(fecha) % 7]!)} ${day} de ${MESES[month - 1]}`
}

/** "Diciembre 2026" (month: 1-12) */
export function monthName(year: number, month: number): string {
  return `${cap(MESES[month - 1]!)} ${year}`
}
