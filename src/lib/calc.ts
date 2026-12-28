import type { DateStr, SetLog, WorkoutSession } from '../data/types'
import { daysInMonth, makeDate } from './dates'
import { createResolver, type PlanData } from './plan'

/** 1RM estimado (Epley): peso * (1 + reps / 30). */
export function epley1RM(weightKg: number, reps: number): number {
  return weightKg * (1 + reps / 30)
}

export interface BestMarks {
  /** Mayor peso levantado en una serie. */
  maxWeight: number
  /** Mejor 1RM estimado. */
  best1RM: number
  /** Serie con mejor 1RM estimado. */
  bestSet: Pick<SetLog, 'weightKg' | 'reps'>
}

/** Mejor marca de una lista de series; null si la lista está vacía. */
export function bestMarks(sets: Pick<SetLog, 'weightKg' | 'reps'>[]): BestMarks | null {
  let result: BestMarks | null = null
  for (const s of sets) {
    const e = epley1RM(s.weightKg, s.reps)
    if (!result) {
      result = { maxWeight: s.weightKg, best1RM: e, bestSet: { weightKg: s.weightKg, reps: s.reps } }
    } else {
      if (s.weightKg > result.maxWeight) result.maxWeight = s.weightKg
      if (e > result.best1RM) {
        result.best1RM = e
        result.bestSet = { weightKg: s.weightKg, reps: s.reps }
      }
    }
  }
  return result
}

export interface MonthProgress {
  /** Días del mes. */
  daysInMonth: number
  /** Días del 1 a hoy (incluido) con sesión 'done' o 'partial'. */
  trained: number
  /** Días planificados (no descanso) del 1 a hoy (incluido). */
  planned: number
  /** % cumplido a hoy, redondeado (0 si no hay días planificados). */
  percent: number
}

/**
 * Cumplimiento del mes a hoy. Un día cuenta como entrenado si tiene al menos una
 * sesión 'done' o 'partial' (decisión: 'partial' cuenta). Los días anteriores a `startDate`
 * (si se indica) no cuentan como planificados. Se limita a [día 1, min(hoy, fin de mes)].
 */
export function monthProgress(
  year: number,
  month: number,
  today: DateStr,
  plan: PlanData,
  sessions: Pick<WorkoutSession, 'date' | 'status'>[],
  startDate?: DateStr,
): MonthProgress {
  const total = daysInMonth(year, month)
  const first = makeDate(year, month, 1)
  const last = makeDate(year, month, total)
  const end = today < last ? today : last

  const trainedDates = new Set<DateStr>()
  for (const s of sessions) {
    if (s.date >= first && s.date <= end && (s.status === 'done' || s.status === 'partial')) {
      trainedDates.add(s.date)
    }
  }

  const resolve = createResolver({ ...plan, today })
  let planned = 0
  for (let d = 1; d <= total; d++) {
    const date = makeDate(year, month, d)
    if (date > end) break
    if (startDate && date < startDate) continue
    if (resolve(date).dayTemplateId !== null) planned++
  }

  const trained = trainedDates.size
  return {
    daysInMonth: total,
    trained,
    planned,
    percent: planned === 0 ? 0 : Math.round((trained / planned) * 100),
  }
}
