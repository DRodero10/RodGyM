import { db as defaultDb, newId, type RodGymDB } from '../../data/db'
import type {
  CardioLog,
  DateStr,
  PlannedDay,
  SessionStatus,
  SetLog,
  WorkoutSession,
} from '../../data/types'
import { loadPlan } from '../../data/planData'
import { bestMarks, type BestMarks } from '../../lib/calc'
import { addDays, weekdayOf } from '../../lib/dates'
import { planPostpone, type PostponePlan } from '../../lib/postpone'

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

/**
 * La sesión está ligada a la fecha; su `dayTemplateId` es el entreno que se hizo de verdad
 * (el que usa el estado automático y el modo en orden). Lo cambia a `dayTemplateId` si existe.
 */
async function pointSession(session: WorkoutSession, dayTemplateId: string | null, db: RodGymDB): Promise<void> {
  if (!dayTemplateId || session.dayTemplateId === dayTemplateId) return
  if (!(await db.dayTemplates.get(dayTemplateId))) return
  await db.workoutSessions.update(session.id, { dayTemplateId })
}

/** Series registradas en la sesión que son de ejercicios de la plantilla. */
async function setsOf(session: WorkoutSession, dayTemplateId: string, db: RodGymDB): Promise<number> {
  const tes = await db.templateExercises.where('dayTemplateId').equals(dayTemplateId).toArray()
  const ids = new Set(tes.map((t) => t.exerciseId))
  return db.setLogs
    .where('sessionId')
    .equals(session.id)
    .filter((l) => ids.has(l.exerciseId))
    .count()
}

/** Recalcula el estado de la sesión salvo que sea manual. */
export async function recomputeStatus(sessionId: string, db: RodGymDB = defaultDb): Promise<void> {
  const session: WorkoutSession | undefined = await db.workoutSessions.get(sessionId)
  if (!session || session.statusManual) return
  const { target, completed } = await countSets(session, db)
  // Sin series (solo cardio o notas) la sesión cuenta como 'partial'.
  const status = computeAutoStatus(completed, target) ?? 'partial'
  if (status !== session.status) await db.workoutSessions.update(sessionId, { status })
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
  if (!Number.isInteger(input.reps) || input.reps < 1) throw new Error('Las repeticiones deben ser un entero mayor que 0')
  if (!Number.isFinite(input.weightKg) || input.weightKg < 0) throw new Error('El peso no es válido')
  // En una transacción: dos pulsaciones seguidas no crean la serie dos veces.
  return db.transaction('rw', [db.workoutSessions, db.dayTemplates, db.templateExercises, db.setLogs], async () => {
    const session = await getOrCreateSession(input.date, input.dayTemplateId, db)
    // Si el día se cambió de plantilla, al apuntar una serie la sesión pasa a la nueva.
    await pointSession(session, input.dayTemplateId, db)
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
    await settleSession(log.sessionId, db)
  })
}

/** Sin series, cardio ni notas. */
async function hasNoData(session: WorkoutSession, db: RodGymDB): Promise<boolean> {
  return (
    !session.notes &&
    (await db.setLogs.where('sessionId').equals(session.id).count()) === 0 &&
    (await db.cardioLogs.where('sessionId').equals(session.id).count()) === 0
  )
}

/** Tras quitar algo: borra la sesión si quedó vacía y sin estado manual; si no, recalcula. */
async function settleSession(sessionId: string, db: RodGymDB): Promise<void> {
  const session: WorkoutSession | undefined = await db.workoutSessions.get(sessionId)
  if (!session) return
  if (!session.statusManual && (await hasNoData(session, db))) await db.workoutSessions.delete(session.id)
  else {
    await repointByLogs(session, db)
    await recomputeStatus(session.id, db)
  }
}

/**
 * Si no queda ninguna serie de la plantilla de la sesión pero sí de otras (se probó otro
 * entreno y se borró), la sesión vuelve a la plantilla con más series.
 */
async function repointByLogs(session: WorkoutSession, db: RodGymDB): Promise<void> {
  if (session.dayTemplateId && (await setsOf(session, session.dayTemplateId, db)) > 0) return
  const logs = await db.setLogs.where('sessionId').equals(session.id).toArray()
  if (logs.length === 0) return
  const tes = await db.templateExercises.where('exerciseId').anyOf(logs.map((l) => l.exerciseId)).toArray()
  const count = new Map<string, number>()
  for (const te of tes) {
    const n = logs.filter((l) => l.exerciseId === te.exerciseId).length
    count.set(te.dayTemplateId, (count.get(te.dayTemplateId) ?? 0) + n)
  }
  const best = [...count].sort((a, b) => b[1] - a[1])[0]
  if (best) await db.workoutSessions.update(session.id, { dayTemplateId: best[0] })
}

/** Fija el estado a mano (queda marcado como manual). Crea la sesión si no existe. */
export async function setSessionStatus(
  date: DateStr,
  dayTemplateId: string | null,
  status: SessionStatus,
  db: RodGymDB = defaultDb,
): Promise<void> {
  const session = await getOrCreateSession(date, dayTemplateId, db)
  // Marcar "hecho" o "a medias" es decir que se hizo el entreno que se está viendo.
  if (status !== 'skipped') await pointSession(session, dayTemplateId, db)
  await db.workoutSessions.update(session.id, { status, statusManual: true })
}

/**
 * Pulsar un estado: lo fija a mano; si ya era el estado manual activo, lo quita
 * (vuelve al automático, o borra la sesión si no tiene nada).
 */
export async function toggleSessionStatus(
  date: DateStr,
  dayTemplateId: string | null,
  status: SessionStatus,
  db: RodGymDB = defaultDb,
): Promise<void> {
  await db.transaction(
    'rw',
    [db.workoutSessions, db.dayTemplates, db.templateExercises, db.setLogs, db.cardioLogs],
    async () => {
      const session = await getSession(date, db)
      if (session?.statusManual && session.status === status) {
        await db.workoutSessions.update(session.id, { statusManual: false })
        await settleSession(session.id, db)
      } else {
        await setSessionStatus(date, dayTemplateId, status, db)
      }
    },
  )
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

/**
 * Guarda el cardio del día (uno por sesión). Vacío o 0 en ambos lo borra (y la sesión, si queda vacía).
 * No crea sesión sin valores ni escribe si nada cambia.
 */
export async function saveCardio(
  date: DateStr,
  dayTemplateId: string | null,
  values: { minutes?: number; km?: number },
  db: RodGymDB = defaultDb,
): Promise<void> {
  const minutes = values.minutes || undefined
  const km = values.km || undefined
  await db.transaction(
    'rw',
    [db.workoutSessions, db.dayTemplates, db.templateExercises, db.setLogs, db.cardioLogs],
    async () => {
      const previous = await getSession(date, db)
      const existing = previous && (await db.cardioLogs.where('sessionId').equals(previous.id).first())
      if (existing?.minutes === minutes && existing?.km === km) return
      if (minutes === undefined && km === undefined) {
        await db.cardioLogs.where('sessionId').equals(previous!.id).delete()
        await settleSession(previous!.id, db)
        return
      }
      const session = await getOrCreateSession(date, dayTemplateId, db)
      const log: CardioLog = {
        id: existing?.id ?? newId(),
        sessionId: session.id,
        ...(minutes !== undefined ? { minutes } : {}),
        ...(km !== undefined ? { km } : {}),
      }
      await db.cardioLogs.put(log)
    },
  )
}

/**
 * Ajusta la sesión de un día al cambiar su entreno. Las series y el cardio nunca se borran.
 * Sin datos: un estado "hecho"/"a medias" marcado a mano pasa al entreno nuevo; lo demás
 * se borra. Con series: solo cambia de plantilla si hay más series de la nueva que de la
 * actual (si no, sigue valiendo lo que se hizo hasta que se apunte una serie nueva).
 */
async function syncSession(date: DateStr, dayTemplateId: string | null, db: RodGymDB): Promise<void> {
  const session = await getSession(date, db)
  if (!session) return
  if (await hasNoData(session, db)) {
    if (dayTemplateId && session.statusManual && session.status !== 'skipped') {
      await db.workoutSessions.update(session.id, { dayTemplateId })
    } else await db.workoutSessions.delete(session.id)
    return
  }
  if (!dayTemplateId || dayTemplateId === session.dayTemplateId) return
  const current = session.dayTemplateId ? await setsOf(session, session.dayTemplateId, db) : 0
  if ((await setsOf(session, dayTemplateId, db)) > current) {
    await db.workoutSessions.update(session.id, { dayTemplateId })
    await recomputeStatus(session.id, db)
  }
}

/** "Cambiar entreno": ese día toca `dayTemplateId` (null = descanso), solo en esa fecha. */
export async function setDayException(
  date: DateStr,
  dayTemplateId: string | null,
  db: RodGymDB = defaultDb,
): Promise<void> {
  await db.transaction(
    'rw',
    [db.plannedDays, db.workoutSessions, db.setLogs, db.cardioLogs, db.templateExercises],
    async () => {
      const { postponed: _was, ...existing } = (await db.plannedDays.get(date)) ?? { date }
      await db.plannedDays.put({ ...existing, date, dayTemplateId })
      await syncSession(date, dayTemplateId, db)
    },
  )
}

/**
 * "Volver al plan": quita el cambio de entreno de un día. El historial (series, cardio,
 * notas) se conserva; una sesión que solo tenía estado se borra.
 */
export async function removeDayException(date: DateStr, db: RodGymDB = defaultDb): Promise<void> {
  await db.transaction(
    'rw',
    [db.plannedDays, db.workoutSessions, db.setLogs, db.cardioLogs, db.templateExercises],
    async () => {
      const existing = await db.plannedDays.get(date)
      if (!existing) return
      const { dayTemplateId: _gone, postponed: _was, ...rest } = existing
      if (rest.intensity === undefined && !rest.note) await db.plannedDays.delete(date)
      else await db.plannedDays.put(rest)
      const session = await getSession(date, db)
      if (!session) return
      if (await hasNoData(session, db)) await db.workoutSessions.delete(session.id)
      else {
        await repointByLogs(session, db)
        await recomputeStatus(session.id, db)
      }
    },
  )
}

/** Días entre `from` y `to` con algo registrado. Un "No entrené" sin más datos no cuenta. */
export async function busyDates(from: DateStr, to: DateStr, db: RodGymDB = defaultDb): Promise<Set<DateStr>> {
  const busy = new Set<DateStr>()
  for (const s of await db.workoutSessions.where('date').between(from, to, true, true).toArray()) {
    if (s.status !== 'skipped' || !(await hasNoData(s, db))) busy.add(s.date)
  }
  return busy
}

/** Lo necesario para deshacer un aplazamiento. */
export interface PostponeUndo {
  /** Excepción que había en cada fecha tocada (undefined = ninguna). */
  plannedDays: { date: DateStr; previous: PlannedDay | undefined }[]
  /** "No entrené" (sin datos) del día aplazado, que se quitó. */
  session?: WorkoutSession
}

/** Aplaza el entreno de `date` (ver `planPostpone`). null si no se puede. */
export async function postponeDay(
  date: DateStr,
  today: DateStr,
  db: RodGymDB = defaultDb,
): Promise<{ plan: PostponePlan; undo: PostponeUndo } | null> {
  return db.transaction('rw', db.tables, async () => {
    const { plan: data, startDate } = await loadPlan(db, today)
    const busy = await busyDates(date, addDays(date, 7 - weekdayOf(date)), db)
    const plan = planPostpone(date, today, data, busy, startDate)
    if (!plan) return null
    const undo: PostponeUndo = { plannedDays: [] }
    for (const move of plan.moves) {
      const previous = await db.plannedDays.get(move.date)
      undo.plannedDays.push({ date: move.date, previous })
      await db.plannedDays.put({ ...previous, date: move.date, dayTemplateId: move.dayTemplateId, postponed: true })
    }
    const session = await getSession(date, db)
    if (session) {
      undo.session = session
      await db.workoutSessions.delete(session.id)
    }
    return { plan, undo }
  })
}

/** Restaura exactamente las excepciones que había antes de aplazar. */
export async function undoPostpone(undo: PostponeUndo, db: RodGymDB = defaultDb): Promise<void> {
  await db.transaction('rw', [db.plannedDays, db.workoutSessions], async () => {
    for (const { date, previous } of undo.plannedDays) {
      if (previous) await db.plannedDays.put(previous)
      else await db.plannedDays.delete(date)
    }
    const { session } = undo
    // Si entretanto se registró algo ese día, manda lo nuevo.
    if (session && !(await getSession(session.date, db))) await db.workoutSessions.put(session)
  })
}
