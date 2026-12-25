import type {
  DateStr,
  DayTemplate,
  Intensity,
  PlannedDay,
  TrainingBlock,
  WeeklySplitEntry,
} from '../data/types'
import { addDays, diffDays, weekdayOf } from './dates'

/** Datos mínimos para resolver qué toca un día. */
export interface PlanData {
  weeklySplit: WeeklySplitEntry[]
  plannedDays: PlannedDay[]
  trainingBlocks: TrainingBlock[]
  /** Plantillas existentes. Si se indica, las referencias a plantillas borradas se ignoran. */
  dayTemplates?: Pick<DayTemplate, 'id'>[]
}

export interface ResolvedDay {
  date: DateStr
  /** Plantilla que toca; null = descanso. */
  dayTemplateId: string | null
  /** Intensidad del día ('moderate' por defecto). null si es descanso. */
  intensity: Intensity | null
  /** Etiqueta de la semana del bloque activo ("Sube un poco"); undefined sin bloque. */
  blockWeekLabel?: string
  /** Semana del bloque activo, empezando en 1; undefined sin bloque. */
  blockWeekNumber?: number
  /** Id del bloque activo. */
  blockId?: string
  /** true si la plantilla o la intensidad vienen de una excepción en plannedDays. */
  isException: boolean
}

/** Bloque activo para una fecha y número de semana (1-based), o null. */
export function findBlockWeek(
  fecha: DateStr,
  blocks: TrainingBlock[],
): { block: TrainingBlock; weekNumber: number } | null {
  let found: { block: TrainingBlock; weekNumber: number } | null = null
  for (const block of blocks) {
    const offset = diffDays(block.startDate, fecha)
    if (offset < 0 || offset >= block.weeks.length * 7) continue
    if (!found || block.startDate > found.block.startDate) {
      found = { block, weekNumber: Math.floor(offset / 7) + 1 }
    }
  }
  return found
}

/**
 * Qué toca en `fecha`.
 * Plantilla: excepción en plannedDays (si define dayTemplateId) > weeklySplit por día de la semana > descanso.
 * Intensidad: excepción (si define intensity) > patrón del bloque activo > 'moderate'.
 */
export function resolveDay(fecha: DateStr, data: PlanData): ResolvedDay {
  const exception = data.plannedDays.find((p) => p.date === fecha)
  const weekday = weekdayOf(fecha)

  const known = data.dayTemplates && new Set(data.dayTemplates.map((t) => t.id))
  const exists = (id: string | null) => id === null || !known || known.has(id)

  // Una excepción que apunta a una plantilla borrada se ignora y manda el split.
  const override =
    exception?.dayTemplateId !== undefined && exists(exception.dayTemplateId)
      ? exception.dayTemplateId
      : undefined
  const fromSplit = data.weeklySplit.find((w) => w.weekday === weekday)?.dayTemplateId ?? null
  const dayTemplateId = override !== undefined ? override : exists(fromSplit) ? fromSplit : null

  const bw = findBlockWeek(fecha, data.trainingBlocks)
  const week = bw?.block.weeks[bw.weekNumber - 1]

  const intensity: Intensity | null =
    dayTemplateId === null
      ? null
      : (exception?.intensity ?? week?.intensityPattern[weekday] ?? 'moderate')

  return {
    date: fecha,
    dayTemplateId,
    intensity,
    blockWeekLabel: week?.label,
    blockWeekNumber: bw?.weekNumber,
    blockId: bw?.block.id,
    isException: override !== undefined || exception?.intensity !== undefined,
  }
}

/** Resuelve un rango de fechas consecutivas (inclusive). */
export function resolveRange(from: DateStr, to: DateStr, data: PlanData): ResolvedDay[] {
  const out: ResolvedDay[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(resolveDay(d, data))
  return out
}
