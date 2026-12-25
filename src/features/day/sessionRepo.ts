import { db as defaultDb, newId, type RodGymDB } from '../../data/db'
import type {
  CardioLog,
  DateStr,
  SessionStatus,
  SetLog,
  WorkoutSession,
} from '../../data/types'
import { bestMarks, type BestMarks } from '../../lib/calc'

/** Estado automático: todas las series objetivo hechas → done; alguna → partial; ninguna → null. */
export function computeAutoStatus(completedSets: number, targetSets: number): SessionStatus | null {
  if (completedSets <= 0) return null
  if (targetSets > 0 && completedSets >= targetSets) return 'done'
  return 'partial'
}

export async function getSession(date: DateStr, db: RodGymDB = defaultDb): Promise<WorkoutSession | undefined> {
  return db.workoutSessions.where('date').equals(date).first()
}

/** Devuelve la sesión del día o la crea (estado inicial 'partial'). */
export async function getOrCreateSession(
  date: DateStr,
  dayTemplateId: string | null,
  db: RodGymDB = defaultDb,
): Promise<WorkoutSession> {
  return db.transaction('rw', [db.workoutSessions, db.dayTemplates], async () => {
    const existing = await getSession(date, db)
    if (existing) {
      // Si la plantilla de la sesión se borró, pasa a la actual para que el estado se pueda recalcular.
      const orphan =
        !!existing.dayTemplateId &&
        !!dayTemplateId &&
        !(await db.dayTemplates.get(existing.dayTemplateId)) &&
        !!(await db.dayTemplates.get(dayTemplateId))
      if (!orphan) return existing
      await db.workoutSessions.update(existing.id, { dayTemplateId })
      return { ...existing, dayTemplateId }
    }
    const session: WorkoutSession = { id: newId(), date, dayTemplateId, status: 'partial' }
    await db.workoutSessions.add(session)
    return session
  })
}

/** Series objetivo de la plantilla (suma de `sets`) y series completadas (limitadas a `sets` por ejercicio). */
async function countSets(session: WorkoutSession, db: RodGymDB) {
  const logs = await db.setLogs.where('sessionId').equals(session.id).toArray()
  let target = 0
  let completed = 0
  if (session.dayTemplateId) {
    const tes = await db.templateExercises.where('dayTemplateId').equals(session.dayTemplateId).toArray()
    for (const te of tes) {
      target += te.sets
      const done = new Set(
        logs.filter((l) => l.exerciseId === te.exerciseId).map((l) => l.setNumber),
      ).size
      completed += Math.min(done, te.sets)
    }
  } else {
    completed = logs.length
  }
  return { target, completed }
}

/** Recalcula el estado de la sesión salvo que sea manual. */
export async function recomputeStatus(sessionId: string, db: RodGymDB = defaultDb): Promise<void> {
  const session: WorkoutSession | undefined = await db.workoutSessions.get(sessionId)
  if (!session || session.statusManual) return
  const { target, completed } = await countSets(session, db)
  const status = computeAutoStatus(completed, target)
  if (status && status !== session.status) await db.workoutSessions.update(sessionId, { status })
}

export interface SaveSetInput {
  date: DateStr
  dayTemplateId: string | null
  exerciseId: string
  setNumber: number
  weightKg: number
  reps: number
  rir?: number
}

/** Crea o actualiza la serie (sessionId + exerciseId + setNumber). Crea la sesión si hace falta. */
export async function saveSet(input: SaveSetInput, db: RodGymDB = defaultDb): Promise<SetLog> {
  // En una transacción: dos pulsaciones seguidas no crean la serie dos veces.
  return db.transaction('rw', [db.workoutSessions, db.dayTemplates, db.templateExercises, db.setLogs], async () => {
    const session = await getOrCreateSession(input.date, input.dayTemplateId, db)
    const existing = await findSetLogs(session.id, input.exerciseId, input.setNumber, db).first()
    const log: SetLog = {
      id: existing?.id ?? newId(),
      sessionId: session.id,
      exerciseId: input.exerciseId,
      setNumber: input.setNumber,
      weightKg: input.weightKg,
      reps: input.reps,
      ...(input.rir !== undefined ? { rir: input.rir } : {}),
    }
    await db.setLogs.put(log)
    await recomputeStatus(session.id, db)
    return log
  })
}

function findSetLogs(sessionId: string, exerciseId: string, setNumber: number, db: RodGymDB) {
  return db.setLogs
    .where('sessionId')
    .equals(sessionId)
    .filter((l) => l.exerciseId === exerciseId && l.setNumber === setNumber)
}

/**
 * Borra la serie (y sus posibles duplicados) y recalcula el estado, todo en una transacción.
 * Si la sesión se queda vacía (sin series, cardio, notas ni estado manual), también se borra.
 */
export async function deleteSet(setId: string, db: RodGymDB = defaultDb): Promise<void> {
  await db.transaction('rw', [db.workoutSessions, db.templateExercises, db.setLogs, db.cardioLogs], async () => {
    const log = await db.setLogs.get(setId)
    if (!log) return
    await findSetLogs(log.sessionId, log.exerciseId, log.setNumber, db).delete()
    const session: WorkoutSession | undefined = await db.workoutSessions.get(log.sessionId)
    if (!session) return
    const empty =
      !session.statusManual &&
      !session.notes &&
      (await db.setLogs.where('sessionId').equals(session.id).count()) === 0 &&
      (await db.cardioLogs.where('sessionId').equals(session.id).count()) === 0
    if (empty) await db.workoutSessions.delete(session.id)
    else await recomputeStatus(session.id, db)
  })
}

/** Fija el estado a mano (queda marcado como manual). Crea la sesión si no existe. */
export async function setSessionStatus(
  date: DateStr,
  dayTemplateId: string | null,
  status: SessionStatus,
  db: RodGymDB = defaultDb,
): Promise<void> {
  const session = await getOrCreateSession(date, dayTemplateId, db)
  await db.workoutSessions.update(session.id, { status, statusManual: true })
}

export interface ExerciseHistory {
  /** Series de la sesión anterior más reciente (ordenadas por setNumber). */
  lastSets: SetLog[]
  /** Mejores marcas históricas (todas las sesiones, incluida la actual). */
  marks: BestMarks | null
}

/** Historial por ejercicio respecto a `date` (la "última sesión" es la más reciente con fecha < date). */
export async function loadHistory(
  exerciseIds: string[],
  date: DateStr,
  db: RodGymDB = defaultDb,
): Promise<Record<string, ExerciseHistory>> {
  const logs = await db.setLogs.where('exerciseId').anyOf(exerciseIds).toArray()
  const sessions = await db.workoutSessions.bulkGet([...new Set(logs.map((l) => l.sessionId))])
  const dateOf = new Map(sessions.filter((s): s is WorkoutSession => !!s).map((s) => [s.id, s.date]))
  const out: Record<string, ExerciseHistory> = {}
  for (const id of exerciseIds) {
    const mine = logs.filter((l) => l.exerciseId === id && dateOf.has(l.sessionId))
    const prev = mine.filter((l) => dateOf.get(l.sessionId)! < date)
    const lastDate = prev.reduce<string>((m, l) => (dateOf.get(l.sessionId)! > m ? dateOf.get(l.sessionId)! : m), '')
    const lastSets = prev
      .filter((l) => dateOf.get(l.sessionId) === lastDate)
      .sort((a, b) => a.setNumber - b.setNumber)
    out[id] = { lastSets, marks: bestMarks(mine) }
  }
  return out
}

/** Último peso registrado para el ejercicio en una sesión anterior a `beforeDate` (el mayor de esa sesión), o null. */
export async function lastWeightFor(
  exerciseId: string,
  beforeDate: DateStr,
  db: RodGymDB = defaultDb,
): Promise<number | null> {
  const h = (await loadHistory([exerciseId], beforeDate, db))[exerciseId]
  if (!h || h.lastSets.length === 0) return null
  return Math.max(...h.lastSets.map((s) => s.weightKg))
}

/** Guarda el cardio del día (uno por sesión). Si ambos valores están vacíos, lo borra. */
export async function saveCardio(
  date: DateStr,
  dayTemplateId: string | null,
  values: { minutes?: number; km?: number },
  db: RodGymDB = defaultDb,
): Promise<void> {
  await db.transaction('rw', [db.workoutSessions, db.dayTemplates, db.cardioLogs], async () => {
    const session = await getOrCreateSession(date, dayTemplateId, db)
    const mine = db.cardioLogs.where('sessionId').equals(session.id)
    if (values.minutes === undefined && values.km === undefined) {
      await mine.delete()
      return
    }
    const existing = await mine.first()
    const log: CardioLog = { id: existing?.id ?? newId(), sessionId: session.id, ...values }
    await db.cardioLogs.put(log)
  })
}

/** Excepción manual: ese día se entrena `dayTemplateId` (p. ej. un día de descanso). */
export async function setDayException(
  date: DateStr,
  dayTemplateId: string | null,
  db: RodGymDB = defaultDb,
): Promise<void> {
  const existing = await db.plannedDays.get(date)
  await db.plannedDays.put({ ...existing, date, dayTemplateId })
}
