import type {
  DateStr,
  DayTemplate,
  Intensity,
  PlanMode,
  PlannedDay,
  TrainingBlock,
  WeeklySplitEntry,
  WorkoutSession,
} from '../data/types'
import { addDays, diffDays, todayStr, weekdayOf } from './dates'

/** Datos mínimos para resolver qué toca un día. */
export interface PlanData {
  weeklySplit: WeeklySplitEntry[]
  plannedDays: PlannedDay[]
  trainingBlocks: TrainingBlock[]
  /** Plantillas existentes. Si se indica, las referencias a plantillas borradas se ignoran. */
  dayTemplates?: (Pick<DayTemplate, 'id'> & Partial<Pick<DayTemplate, 'order' | 'name'>>)[]
  /** Si falta, 'weekly'. */
  mode?: PlanMode
  /** Solo modo en orden: sesiones registradas (todas, no solo las del rango). */
  sessions?: Pick<WorkoutSession, 'date' | 'status' | 'dayTemplateId'>[]
  /** Solo modo en orden: desde hoy se proyecta. Por defecto, la fecha actual. */
  today?: DateStr
  /** Solo modo en orden: antes de esta fecha no había plan (solo se ve lo hecho o cambiado). */
  startDate?: DateStr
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

/** Ordena por `order` y luego por nombre. */
export function sortTemplates<T extends { order?: number; name?: string }>(list: T[]): T[] {
  return list
    .slice()
    .sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || (a.name ?? '').localeCompare(b.name ?? '', 'es'))
}

/**
 * Modo "en orden": qué plantilla toca cada día.
 *
 * La secuencia son los tipos de día en su orden. Toca el siguiente al último entreno
 * hecho o a medias (la plantilla de su sesión). Un día pasado sin entrenar muestra el
 * que tocaba y no avanza; desde hoy se proyecta suponiendo que se cumple. Antes de
 * `startDate` no toca nada, aunque las sesiones de entonces sí cuentan.
 *
 * El estado antes de un día pasado solo depende de la última sesión anterior (búsqueda
 * binaria), así que no hace falta recorrer el historial; el futuro se calcula una vez
 * desde hoy y se guarda.
 */
function sequenceTemplates(data: PlanData, overrideOf: (d: DateStr) => string | null | undefined) {
  const order = sortTemplates(data.dayTemplates ?? []).map((t) => t.id)
  const position = new Map(order.map((id, i) => [id, i]))
  const today = data.today ?? todayStr()
  /** Posición del siguiente entreno tras `id`. */
  const after = (id: string) => (position.get(id)! + 1) % order.length

  const done = (data.sessions ?? [])
    .filter((s) => (s.status === 'done' || s.status === 'partial') && !!s.dayTemplateId && position.has(s.dayTemplateId))
    .sort((a, b) => a.date.localeCompare(b.date))
  const doneOn = new Map(done.map((s) => [s.date, s.dayTemplateId!]))
  const skipped = new Set((data.sessions ?? []).filter((s) => s.status === 'skipped').map((s) => s.date))
  const gymDays = new Set(
    data.weeklySplit.filter((w) => w.dayTemplateId !== null && position.has(w.dayTemplateId)).map((w) => w.weekday),
  )

  const pointerBefore = (date: DateStr): number => {
    let lo = 0
    let hi = done.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (done[mid]!.date < date) lo = mid + 1
      else hi = mid
    }
    return lo === 0 ? 0 : after(done[lo - 1]!.dayTemplateId!)
  }

  const templateAt = (date: DateStr, pointer: number): string | null => {
    const override = overrideOf(date)
    if (override !== undefined) return override
    const gym = gymDays.has(weekdayOf(date)) && !(data.startDate && date < data.startDate)
    return doneOn.get(date) ?? (gym ? (order[pointer] ?? null) : null)
  }

  const projected = new Map<DateStr, string | null>()
  let cursor = today
  let pointer = pointerBefore(today)

  return (date: DateStr): string | null => {
    if (date <= today) return templateAt(date, pointerBefore(date))
    while (cursor <= date) {
      const id = templateAt(cursor, pointer)
      projected.set(cursor, id)
      const real = doneOn.get(cursor)
      if (real) pointer = after(real)
      else if (id !== null && !skipped.has(cursor)) pointer = after(id)
      cursor = addDays(cursor, 1)
    }
    return projected.get(date) ?? null
  }
}

/**
 * Prepara los datos una vez y devuelve la función que resuelve cada fecha.
 * Plantilla: excepción en plannedDays (si define dayTemplateId) > modo (semanal: weeklySplit
 * por día de la semana; en orden: ver `sequenceTemplates`) > descanso.
 * Intensidad: excepción (si define intensity) > patrón del bloque activo > 'moderate'.
 */
export function createResolver(data: PlanData): (fecha: DateStr) => ResolvedDay {
  const exceptions = new Map<DateStr, PlannedDay>()
  for (const p of data.plannedDays) if (!exceptions.has(p.date)) exceptions.set(p.date, p)
  const known = data.dayTemplates && new Set(data.dayTemplates.map((t) => t.id))
  const exists = (id: string | null) => id === null || !known || known.has(id)
  const sequence = data.mode === 'sequence'

  // Una excepción que apunta a una plantilla borrada se ignora y manda el plan.
  const overrideOf = (fecha: DateStr): string | null | undefined => {
    const e = exceptions.get(fecha)
    if (e?.dayTemplateId === undefined || !exists(e.dayTemplateId)) return undefined
    if (sequence && e.postponed) return undefined
    return e.dayTemplateId
  }
  const inOrder = sequence ? sequenceTemplates(data, overrideOf) : null

  return (fecha) => {
    const exception = exceptions.get(fecha)
    const weekday = weekdayOf(fecha)
    const override = overrideOf(fecha)

    let dayTemplateId: string | null
    if (inOrder) dayTemplateId = inOrder(fecha)
    else if (override !== undefined) dayTemplateId = override
    else {
      const fromSplit = data.weeklySplit.find((w) => w.weekday === weekday)?.dayTemplateId ?? null
      dayTemplateId = exists(fromSplit) ? fromSplit : null
    }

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
}

/** Qué toca en `fecha`. Para varias fechas, usar `createResolver`. */
export function resolveDay(fecha: DateStr, data: PlanData): ResolvedDay {
  return createResolver(data)(fecha)
}

/** Resuelve un rango de fechas consecutivas (inclusive). */
export function resolveRange(from: DateStr, to: DateStr, data: PlanData): ResolvedDay[] {
  const resolve = createResolver(data)
  const out: ResolvedDay[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(resolve(d))
  return out
}
