/** Funciones puras de pasos y sueño (sin plugin ni almacenamiento). Las horas son locales. */
import type { DateStr } from '../data/types'
import { addDays, parseDate, todayStr } from '../lib/dates'

export interface DaySteps {
  date: DateStr
  steps: number
}

export type SleepPhase = 'awake' | 'rem' | 'light' | 'deep' | 'asleep'

/** Sesión de sueño tal como llega de Health Connect (fechas ISO 8601). */
export interface SleepSample {
  startDate: string
  endDate: string
  stages?: { startDate: string; endDate: string; stage: string }[]
}

export interface SleepNight {
  /** Hora de acostarse y de levantarse (ISO 8601). */
  start: string
  end: string
  /** Tiempo dormido: lo cubierto por las sesiones menos los ratos despierto. */
  minutes: number
  /** Fases en orden; vacío si ninguna fuente las da. */
  stages: { phase: SleepPhase; minutes: number }[]
}

/** Momento local a la hora en punto de una fecha. */
export function atHour(date: DateStr, hour: number): Date {
  const { year, month, day } = parseDate(date)
  return new Date(year, month - 1, day, hour)
}

/** Las `n` fechas que acaban en `today`, de la más antigua a hoy. */
export function lastDates(today: DateStr, n: number): DateStr[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1))
}

/** Suma los tramos de pasos en el día local en el que empiezan. Los días sin tramos quedan a 0. */
export function stepsByDay(samples: { startDate: string; value: number }[], dates: DateStr[]): DaySteps[] {
  const totals = new Map<DateStr, number>(dates.map((d) => [d, 0]))
  for (const s of samples) {
    const date = todayStr(new Date(s.startDate))
    const prev = totals.get(date)
    if (prev !== undefined && Number.isFinite(s.value)) totals.set(date, prev + Math.max(0, s.value))
  }
  return dates.map((date) => ({ date, steps: Math.round(totals.get(date)!) }))
}

type Interval = [number, number]

/** Une intervalos que se solapan o que están separados como mucho `gap` milisegundos. */
export function mergeIntervals(list: Interval[], gap = 0): Interval[] {
  const out: Interval[] = []
  for (const [a, b] of list.slice().sort((x, y) => x[0] - y[0])) {
    const last = out.at(-1)
    if (last && a <= last[1] + gap) last[1] = Math.max(last[1], b)
    else out.push([a, b])
  }
  return out
}

const total = (list: Interval[]) => list.reduce((sum, [a, b]) => sum + b - a, 0)
const toMin = (ms: number) => Math.round(ms / 60_000)
const PHASES: readonly string[] = ['awake', 'rem', 'light', 'deep', 'asleep']
/** Despertarse menos de este rato no parte la noche en dos. */
const NIGHT_GAP = 60 * 60_000

/**
 * "La última noche": entre las 18:00 de ayer y las 14:00 de hoy. Las sesiones solapadas (varias
 * fuentes) o casi seguidas forman un bloque, y gana el bloque con más sueño (las siestas sueltas no).
 */
export function lastNightSleep(samples: SleepSample[], today: DateStr): SleepNight | null {
  const from = atHour(addDays(today, -1), 18).getTime()
  const to = atHour(today, 14).getTime()
  const sessions = samples
    .map((s) => ({ a: Date.parse(s.startDate), b: Date.parse(s.endDate), stages: s.stages ?? [] }))
    .filter((s) => s.b > s.a && s.b > from && s.a < to)
  if (sessions.length === 0) return null

  const spans = sessions.map((s): Interval => [s.a, s.b])
  const blocks = mergeIntervals(spans, NIGHT_GAP).map(([a, b]) => {
    const inside = sessions.filter((s) => s.a >= a && s.b <= b)
    return { a, b, inside, covered: total(mergeIntervals(inside.map((s): Interval => [s.a, s.b]))) }
  })
  const night = blocks.reduce((best, x) => (x.covered >= best.covered ? x : best))

  // Las fases de sesiones que se pisan no se suman dos veces: manda la sesión más larga.
  const used: Interval[] = []
  const stages: { phase: SleepPhase; a: number; b: number }[] = []
  for (const s of night.inside.filter((x) => x.stages.length > 0).sort((x, y) => y.b - y.a - (x.b - x.a))) {
    if (used.some(([a, b]) => s.a < b && s.b > a)) continue
    used.push([s.a, s.b])
    for (const st of s.stages) {
      const a = Math.max(s.a, Date.parse(st.startDate))
      const b = Math.min(s.b, Date.parse(st.endDate))
      if (b > a && PHASES.includes(st.stage)) stages.push({ phase: st.stage as SleepPhase, a, b })
    }
  }
  stages.sort((x, y) => x.a - y.a)
  const awake = total(stages.filter((s) => s.phase === 'awake').map((s): Interval => [s.a, s.b]))

  return {
    start: new Date(night.a).toISOString(),
    end: new Date(night.b).toISOString(),
    minutes: toMin(night.covered - awake),
    stages: stages.map((s) => ({ phase: s.phase, minutes: toMin(s.b - s.a) })),
  }
}

/** "7 h 12 min", "45 min", "8 h". */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

/** 12345 → "12.345". */
export function formatSteps(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}
