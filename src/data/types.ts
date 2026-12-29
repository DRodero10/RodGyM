/** Tipos del modelo de datos (ver docs/PLAN.md, sección 5). Ids: string (crypto.randomUUID). */

/** Fecha local en formato 'YYYY-MM-DD'. */
export type DateStr = string

/** Día de la semana: 1 = lunes ... 7 = domingo. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export type Intensity = 'heavy' | 'moderate' | 'light'
export type SessionStatus = 'done' | 'partial' | 'skipped'

/** Cómo se decide qué toca: por día de la semana o siguiendo los tipos de día en orden. */
export type PlanMode = 'weekly' | 'sequence'

export type Goal = 'strength' | 'muscle' | 'fat_loss' | 'health'
export type Level = 'beginner' | 'intermediate' | 'advanced'
export type Equipment = 'full_gym' | 'dumbbells' | 'bodyweight'

/** Perfil único (id fijo 'me'). */
export interface Profile {
  id: string
  goal?: Goal
  level?: Level
  equipment?: Equipment
  availableDays?: Weekday[]
  sessionMinutes?: number
  limitations?: string[]
  units: 'kg'
  /** Fecha (YYYY-MM-DD) de la última copia de seguridad exportada. */
  lastBackupAt?: string
  /** Primer día de uso (YYYY-MM-DD): los días anteriores no cuentan como planificados. */
  startDate?: DateStr
  /** Modo de planificación; si falta, 'weekly'. */
  planMode?: PlanMode
  /** Repeticiones con las que se rellena cada serie nueva (1–100); si falta, 10. */
  defaultReps?: number
  /** Agua: objetivo diario en ml (si falta, 2000). */
  waterGoalMl?: number
  /** Agua: tamaño del vaso rápido en ml (250). */
  waterGlassMl?: number
  /** Agua: tamaño de la botella en ml (500). */
  waterBottleMl?: number
  /** Agua: avisos para beber (desactivados si falta). */
  waterReminders?: boolean
  /** Agua: minutos entre avisos (90). */
  waterIntervalMin?: number
  /** Agua: inicio de la franja de avisos 'HH:mm' (09:00). */
  waterFrom?: string
  /** Agua: fin de la franja 'HH:mm' (22:00). Si no es posterior al inicio, acaba al día siguiente. */
  waterTo?: string
}

export interface Exercise {
  id: string
  name: string
  variant?: string
  muscleGroup: string
  pattern?: string
  equipment?: Equipment
  avoidFor?: string[]
  isCustom: boolean
  /** Unidad del objetivo: repeticiones (por defecto) o segundos (isométricos). */
  unit?: 'reps' | 'seconds'
}

export interface DayTemplate {
  id: string
  name: string
  hasCardio: boolean
  /** Posición en las listas (0..n). */
  order?: number
}

export interface TemplateExercise {
  id: string
  dayTemplateId: string
  exerciseId: string
  order: number
  sets: number
  repsMin: number
  repsMax: number
  rirTarget?: number
  restSeconds?: number
  /** Nota libre del ejercicio en esta plantilla. */
  note?: string
}

/** Qué plantilla toca cada día de la semana. dayTemplateId null = descanso. */
export interface WeeklySplitEntry {
  weekday: Weekday
  dayTemplateId: string | null
}

/**
 * Una semana de un bloque de entrenamiento.
 * - label: texto mostrado en la vista del día ("Base", "Sube un poco", "Aprieta", "Descarga").
 * - intensityPattern: intensidad por día de la semana (1 = lunes ... 7 = domingo).
 *   Los días que falten en el patrón usan 'moderate'.
 */
export interface BlockWeek {
  label: string
  intensityPattern: Partial<Record<Weekday, Intensity>>
}

/**
 * Bloque de entrenamiento (periodización).
 * - startDate: fecha (YYYY-MM-DD) del primer día de la semana 1. Normalmente un lunes,
 *   pero no se exige: la semana N del bloque abarca los días [startDate + 7*(N-1), startDate + 7*N).
 * - weeks: semanas del bloque, en orden. El bloque está activo para una fecha si cae dentro de
 *   [startDate, startDate + 7*weeks.length). Fuera de ese rango no aplica (no se repite).
 * - Si dos bloques cubren la misma fecha, gana el que tenga startDate más reciente.
 */
export interface TrainingBlock {
  id: string
  name?: string
  startDate: DateStr
  weeks: BlockWeek[]
}

/**
 * Excepción manual para una fecha concreta (clave primaria: date).
 * - dayTemplateId: undefined = seguir el split semanal; null = descanso; string = esa plantilla.
 * - intensity: undefined = seguir el bloque (o 'moderate').
 */
export interface PlannedDay {
  date: DateStr
  dayTemplateId?: string | null
  intensity?: Intensity
  note?: string
  /**
   * true si la plantilla la puso "Aplazar al próximo día". Es un ajuste del modo semanal:
   * el modo "en orden" lo ignora (ya corre los entrenos solo).
   */
  postponed?: boolean
}

export interface WorkoutSession {
  id: string
  date: DateStr
  dayTemplateId: string | null
  status: SessionStatus
  /** true cuando el usuario fijó el estado a mano (no se recalcula). */
  statusManual?: boolean
  notes?: string
}

export interface SetLog {
  id: string
  sessionId: string
  exerciseId: string
  setNumber: number
  weightKg: number
  reps: number
  rir?: number
}

export interface CardioLog {
  id: string
  sessionId: string
  minutes?: number
  km?: number
}

/** Un trago de agua apuntado. */
export interface WaterLog {
  id: string
  date: DateStr
  /** Momento exacto (ISO 8601). */
  at: string
  ml: number
}

/** Las dos últimas formas son las del aparato dental. */
export type PillShape = 'capsule' | 'round' | 'oval' | 'drops' | 'sachet' | 'aligner' | 'retainer'
export type PillColor = 'blue' | 'green' | 'yellow' | 'orange' | 'red' | 'pink' | 'purple' | 'white'

export type MedicationKind = 'med' | 'dental'
export type DentalAction = 'put' | 'remove'

/** Cambio de férula cada cierto número de días. */
export interface AlignerChange {
  everyDays: number
  /** Fecha en la que se puso la férula actual. */
  since: DateStr
  /** Número de la férula actual y total del tratamiento (opcionales). */
  current?: number
  total?: number
}

export interface Medication {
  id: string
  name: string
  /** Texto libre, p. ej. "1 comprimido". */
  dose: string
  shape: PillShape
  color: PillColor
  /** Horas de toma 'HH:mm', ordenadas y sin repetir. */
  times: string[]
  days: Weekday[]
  active: boolean
  notes?: string
  /** Si falta, 'med'. */
  kind?: MedicationKind
  /** Solo aparato dental: qué hacer a cada hora de `times`; si falta, 'put'. */
  timeActions?: Record<string, DentalAction>
  /** Solo aparato dental. */
  alignerChange?: AlignerChange
}

/** Lo que pasó con una toma. Id determinista: medicamento + fecha + hora. Sin registro = pendiente. */
export interface MedicationDose {
  id: string
  medicationId: string
  date: DateStr
  /** Hora programada 'HH:mm'. */
  time: string
  takenAt: string | null
  skipped?: boolean
}
