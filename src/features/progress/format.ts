import type { DateStr } from '../../data/types'
import { parseDate } from '../../lib/dates'
import type { Metric } from '../../lib/stats'

/** Colores de las series: el lima del tema, oscurecido, y un violeta. Validados sobre --color-card. */
export const SERIES_MAIN = '#8aab1e'
export const SERIES_1RM = '#8b7cf6'

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export function shortDate(date: DateStr): string {
  const { month, day } = parseDate(date)
  return `${day} ${MONTHS[month - 1]}`
}

export const fullDate = (date: DateStr): string => `${shortDate(date)} ${parseDate(date).year}`

export const num = (v: number): string => v.toLocaleString('es-ES', { maximumFractionDigits: 1 })

export const unitOf: Record<Metric | '1rm', string> = { weight: 'kg', '1rm': 'kg', reps: 'reps', seconds: 's' }

export const withUnit = (v: number, kind: Metric | '1rm'): string => `${num(v)} ${unitOf[kind]}`
