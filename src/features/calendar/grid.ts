import type { DateStr, DayTemplate, Intensity, SessionStatus, WorkoutSession } from '../../data/types'
import { daysInMonth, makeDate, weekdayOf } from '../../lib/dates'
import { createResolver, type PlanData } from '../../lib/plan'

export interface DayCell {
  date: DateStr
  day: number
  /** Plantilla planificada; null = descanso. */
  dayTemplateId: string | null
  /** Nombre de la plantilla partido por " + " en líneas ("Pecho", "+ run"). Vacío si es descanso. */
  nameLines: string[]
  intensity: Intensity | null
  /** Marca del día: sesión registrada, o 'skipped' si era pasado y planificado sin sesión. */
  status: SessionStatus | null
  isToday: boolean
  isFuture: boolean
  /** Anterior al primer día de uso (startDate): sin ✕ y atenuado. */
  isBeforeStart: boolean
}

/** Semanas (lunes a domingo); null = hueco fuera del mes. */
export type MonthGrid = (DayCell | null)[][]

const PRIORITY: Record<SessionStatus, number> = { done: 3, partial: 2, skipped: 1 }

/** Parte "Pecho + run" en ["Pecho", "+ run"]. */
export function splitName(name: string): string[] {
  const parts = name.split(' + ')
  return parts.map((p, i) => (i === 0 ? p : `+ ${p}`))
}

export function buildMonthGrid(
  year: number,
  month: number,
  today: DateStr,
  plan: PlanData,
  templates: Pick<DayTemplate, 'id' | 'name'>[],
  sessions: Pick<WorkoutSession, 'date' | 'status'>[],
  startDate?: DateStr,
): MonthGrid {
  const byDate = new Map<DateStr, SessionStatus>()
  for (const s of sessions) {
    const prev = byDate.get(s.date)
    if (!prev || PRIORITY[s.status] > PRIORITY[prev]) byDate.set(s.date, s.status)
  }
  const resolve = createResolver({ ...plan, today })
  const names = new Map(templates.map((t) => [t.id, t.name]))

  const total = daysInMonth(year, month)
  const lead = weekdayOf(makeDate(year, month, 1)) - 1
  const flat: (DayCell | null)[] = Array.from({ length: lead }, () => null)

  for (let day = 1; day <= total; day++) {
    const date = makeDate(year, month, day)
    const r = resolve(date)
    const isFuture = date > today
    let status: SessionStatus | null = byDate.get(date) ?? null
    const isBeforeStart = !!startDate && date < startDate
    if (!status && !isBeforeStart && date < today && r.dayTemplateId !== null) status = 'skipped'
    const name = r.dayTemplateId !== null ? (names.get(r.dayTemplateId) ?? '') : ''
    flat.push({
      date,
      day,
      dayTemplateId: r.dayTemplateId,
      nameLines: name ? splitName(name) : [],
      intensity: r.intensity,
      status,
      isToday: date === today,
      isFuture,
      isBeforeStart,
    })
  }
  while (flat.length % 7 !== 0) flat.push(null)

  const weeks: MonthGrid = []
  for (let i = 0; i < flat.length; i += 7) weeks.push(flat.slice(i, i + 7))
  return weeks
}

/** Mes de la URL ("2026-11"); undefined si falta o no es válido. */
export function parseMonthParam(value: string | null): { year: number; month: number } | undefined {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value ?? '')
  return m ? { year: Number(m[1]), month: Number(m[2]) } : undefined
}
