/**
 * Cálculos de la pantalla de Progreso. Funciones puras: reciben las tablas ya leídas.
 *
 * Criterios:
 * - Día entrenado: fecha (<= hoy) con alguna sesión 'done' o 'partial'.
 * - Las series de sesiones 'skipped' ("no entrené") o con fecha futura no cuentan.
 * - Semanas de lunes a domingo.
 */
import { MUSCLE_GROUPS } from '../data/catalog'
import type { DateStr, DayTemplate, Exercise, SetLog, WeeklySplitEntry, WorkoutSession } from '../data/types'
import { epley1RM } from './calc'
import { addDays, weekdayOf } from './dates'

type SessionLike = Pick<WorkoutSession, 'id' | 'date' | 'status'>

export const weekStart = (date: DateStr): DateStr => addDays(date, 1 - weekdayOf(date))

export function trainedDates(sessions: Pick<WorkoutSession, 'date' | 'status'>[], today: DateStr): Set<DateStr> {
  const out = new Set<DateStr>()
  for (const s of sessions) {
    if (s.date <= today && (s.status === 'done' || s.status === 'partial')) out.add(s.date)
  }
  return out
}

/** Días de gimnasio por semana según el split (las plantillas borradas cuentan como descanso). */
export function weeklyGoal(split: WeeklySplitEntry[], templates?: Pick<DayTemplate, 'id'>[]): number {
  const known = templates && new Set(templates.map((t) => t.id))
  return split.filter((e) => e.dayTemplateId !== null && (!known || known.has(e.dayTemplateId))).length
}

function daysPerWeek(dates: Set<DateStr>): Map<DateStr, number> {
  const out = new Map<DateStr, number>()
  for (const d of dates) {
    const w = weekStart(d)
    out.set(w, (out.get(w) ?? 0) + 1)
  }
  return out
}

/**
 * Semanas seguidas cumpliendo el objetivo (con objetivo 0 basta un entreno). La semana en curso
 * suma si ya lo cumple; si todavía no, no rompe la racha.
 */
export function weekStreak(dates: Set<DateStr>, goal: number, today: DateStr): number {
  const counts = daysPerWeek(dates)
  const needed = Math.max(1, goal)
  const met = (w: DateStr) => (counts.get(w) ?? 0) >= needed
  const current = weekStart(today)
  let streak = met(current) ? 1 : 0
  for (let w = addDays(current, -7); met(w); w = addDays(w, -7)) streak++
  return streak
}

export interface WeekCount {
  /** Lunes de la semana. */
  start: DateStr
  days: number
  current: boolean
}

/** Las últimas `n` semanas, de la más antigua a la actual. */
export function weeklyCounts(dates: Set<DateStr>, today: DateStr, n = 12): WeekCount[] {
  const counts = daysPerWeek(dates)
  const current = weekStart(today)
  return Array.from({ length: n }, (_, i) => {
    const start = addDays(current, -7 * (n - 1 - i))
    return { start, days: counts.get(start) ?? 0, current: start === current }
  })
}

export interface Summary {
  monthDays: number
  streak: number
  total: number
}

export function summarize(dates: Set<DateStr>, goal: number, today: DateStr): Summary {
  const month = today.slice(0, 7)
  let monthDays = 0
  for (const d of dates) if (d.startsWith(month)) monthDays++
  return { monthDays, streak: weekStreak(dates, goal, today), total: dates.size }
}

/** 'weight': kg y 1RM. 'reps': nunca se ha usado peso. 'seconds': ejercicio por tiempo. */
export type Metric = 'weight' | 'reps' | 'seconds'

export interface ExercisePoint {
  date: DateStr
  maxWeight: number
  best1RM: number
  /** Mayor número de repeticiones (o de segundos) en una serie. */
  maxReps: number
}

export interface ExerciseProgress {
  id: string
  name: string
  metric: Metric
  /** Un punto por día, en orden cronológico. */
  points: ExercisePoint[]
}

/** Ejercicios con alguna serie registrada, del usado más recientemente al más antiguo. */
export function exerciseProgress(
  sessions: SessionLike[],
  sets: Pick<SetLog, 'sessionId' | 'exerciseId' | 'weightKg' | 'reps'>[],
  exercises: Pick<Exercise, 'id' | 'name' | 'variant' | 'unit'>[],
  today: DateStr,
): ExerciseProgress[] {
  const dateOf = new Map<string, DateStr>()
  for (const s of sessions) if (s.status !== 'skipped' && s.date <= today) dateOf.set(s.id, s.date)

  const byExercise = new Map<string, Map<DateStr, ExercisePoint>>()
  for (const s of sets) {
    const date = dateOf.get(s.sessionId)
    if (!date || !(s.reps > 0) || !(s.weightKg >= 0)) continue
    let days = byExercise.get(s.exerciseId)
    if (!days) byExercise.set(s.exerciseId, (days = new Map()))
    const e = epley1RM(s.weightKg, s.reps)
    const p = days.get(date)
    if (!p) days.set(date, { date, maxWeight: s.weightKg, best1RM: e, maxReps: s.reps })
    else {
      p.maxWeight = Math.max(p.maxWeight, s.weightKg)
      p.best1RM = Math.max(p.best1RM, e)
      p.maxReps = Math.max(p.maxReps, s.reps)
    }
  }

  const catalog = new Map(exercises.map((e) => [e.id, e]))
  let deleted = 0
  const out: ExerciseProgress[] = []
  for (const [id, days] of byExercise) {
    const points = [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
    const ex = catalog.get(id)
    const name = ex
      ? ex.variant
        ? `${ex.name} · ${ex.variant}`
        : ex.name
      : `Ejercicio eliminado${++deleted > 1 ? ` (${deleted})` : ''}`
    const metric: Metric =
      ex?.unit === 'seconds' ? 'seconds' : points.some((p) => p.maxWeight > 0) ? 'weight' : 'reps'
    out.push({ id, name, metric, points })
  }
  return out.sort(
    (a, b) => b.points.at(-1)!.date.localeCompare(a.points.at(-1)!.date) || a.name.localeCompare(b.name),
  )
}

/** El ejercicio con más días registrados (a igualdad, el más reciente de la lista). */
export function mostTrained(list: ExerciseProgress[]): ExerciseProgress | undefined {
  return list.reduce<ExerciseProgress | undefined>(
    (best, e) => (!best || e.points.length > best.points.length ? e : best),
    undefined,
  )
}

/** Valor principal de un día según el tipo de ejercicio. */
export const mainValue = (metric: Metric, p: ExercisePoint): number =>
  metric === 'weight' ? p.maxWeight : p.maxReps

export interface Best {
  value: number
  /** Primer día en que se consiguió. */
  date: DateStr
}

export function bestOf(points: ExercisePoint[], value: (p: ExercisePoint) => number): Best | null {
  let best: Best | null = null
  for (const p of points) {
    const v = value(p)
    if (!best || v > best.value + 1e-9) best = { value: v, date: p.date }
  }
  return best
}

export interface Change {
  /** Último día menos primer día. */
  delta: number
  /** null si el primer valor es 0. */
  percent: number | null
}

export function changeSinceFirst(metric: Metric, points: ExercisePoint[]): Change | null {
  if (points.length < 2) return null
  const first = mainValue(metric, points[0]!)
  const delta = mainValue(metric, points.at(-1)!) - first
  return { delta, percent: first > 0 ? (delta / first) * 100 : null }
}

export interface RecentRecord {
  exerciseId: string
  name: string
  kind: 'weight' | '1rm' | 'reps' | 'seconds'
  previous: number
  value: number
  date: DateStr
}

/** Si en los días >= `since` se superó la mejor marca: valor anterior a la ventana → marca actual. */
function brokenRecord(points: ExercisePoint[], value: (p: ExercisePoint) => number, since: DateStr) {
  let best: number | null = null
  let previous: number | null = null
  let latest: { value: number; date: DateStr } | null = null
  for (const p of points) {
    const v = value(p)
    // La primera sesión no es un récord: no había nada que superar.
    if (best !== null && v > best + 1e-9 && p.date >= since) {
      previous ??= best
      latest = { value: v, date: p.date }
    }
    if (best === null || v > best) best = v
  }
  return latest && previous !== null ? { previous, ...latest } : null
}

/** Récords batidos en los últimos `days` días (hoy incluido). El de peso tiene prioridad sobre el de 1RM. */
export function recentRecords(list: ExerciseProgress[], today: DateStr, days = 30): RecentRecord[] {
  const since = addDays(today, 1 - days)
  const out: RecentRecord[] = []
  for (const e of list) {
    let kind: RecentRecord['kind'] = e.metric
    let r = brokenRecord(e.points, (p) => mainValue(e.metric, p), since)
    if (!r && e.metric === 'weight') {
      kind = '1rm'
      r = brokenRecord(e.points, (p) => p.best1RM, since)
    }
    if (r) out.push({ exerciseId: e.id, name: e.name, kind, ...r })
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name))
}

/** Músculos que se pintan en el cuerpo: los grupos del catálogo salvo 'Cardio'. */
export type Muscle = Exclude<(typeof MUSCLE_GROUPS)[number], 'Cardio'>
export const MUSCLES = MUSCLE_GROUPS.filter((g): g is Muscle => g !== 'Cardio')

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

const LEGS: Muscle[] = ['Cuádriceps', 'Femoral', 'Glúteo', 'Gemelo']
const ARMS: Muscle[] = ['Bíceps', 'Tríceps']
/** Grupos genéricos o con otro nombre (rutinas importadas). Claves sin tildes y en minúscula. */
const ALIASES: Record<string, Muscle[]> = {
  pierna: LEGS,
  piernas: LEGS,
  brazo: ARMS,
  brazos: ARMS,
  hombros: ['Hombro'],
  gluteos: ['Glúteo'],
  gemelos: ['Gemelo'],
  pantorrilla: ['Gemelo'],
  isquios: ['Femoral'],
  isquiotibiales: ['Femoral'],
  abdominales: ['Abdomen'],
  abs: ['Abdomen'],
  core: ['Abdomen'],
}

/** Músculos de un grupo; vacío si no se pinta ('Cardio', 'Cuerpo completo', desconocidos). */
export function musclesOf(group: string): Muscle[] {
  const key = plain(group)
  const exact = MUSCLES.find((m) => plain(m) === key)
  return exact ? [exact] : (ALIASES[key] ?? [])
}

export interface MuscleSets {
  sets: Record<Muscle, number>
  /** Series que no van a ningún músculo: ejercicio eliminado o grupo que no se pinta. */
  other: number
}

/**
 * Series por músculo entre `from` y `to` (ambos incluidos), sin sesiones 'skipped'.
 * Una serie de un grupo genérico ('Pierna') suma en cada uno de sus músculos.
 */
export function setsByMuscle(
  setLogs: Pick<SetLog, 'sessionId' | 'exerciseId' | 'reps'>[],
  sessions: SessionLike[],
  exercises: Pick<Exercise, 'id' | 'muscleGroup'>[],
  from: DateStr,
  to: DateStr,
): MuscleSets {
  const valid = new Set<string>()
  for (const s of sessions) if (s.status !== 'skipped' && s.date >= from && s.date <= to) valid.add(s.id)
  const muscles = new Map(exercises.map((e) => [e.id, musclesOf(e.muscleGroup)]))
  const sets = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>
  let other = 0
  for (const s of setLogs) {
    if (!valid.has(s.sessionId) || !(s.reps > 0)) continue
    const list = muscles.get(s.exerciseId) ?? []
    if (list.length === 0) other++
    for (const m of list) sets[m]++
  }
  return { sets, other }
}

/** Nivel de 0 (sin series) a 4, relativo al músculo más trabajado. */
export function muscleLevel(sets: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (sets <= 0 || max <= 0) return 0
  return Math.min(4, Math.ceil((sets / max) * 4)) as 1 | 2 | 3 | 4
}

/** Marcas "redondas" para un eje: paso 1, 2, 2,5 o 5 × 10ⁿ, cubriendo [min, max]. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (max <= min) {
    const pad = Math.max(1, Math.abs(max) * 0.1)
    min = Math.max(0, min - pad)
    max = max + pad
  }
  const raw = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!
  const from = Math.floor(min / step) * step
  const n = Math.ceil((max - from) / step - 1e-9)
  return Array.from({ length: n + 1 }, (_, i) => Number((from + i * step).toFixed(4)))
}
