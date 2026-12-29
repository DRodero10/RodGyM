import Dexie, { type EntityTable, type Table } from 'dexie'
import { dismissToast, toast } from '../ui/toastStore'
import type {
  CardioLog,
  DayTemplate,
  Exercise,
  Medication,
  MedicationDose,
  PlannedDay,
  Profile,
  SetLog,
  TemplateExercise,
  TrainingBlock,
  WaterLog,
  WeeklySplitEntry,
  WorkoutSession,
} from './types'

/** Versión del esquema de Dexie y del formato de copia de seguridad. */
export const SCHEMA_VERSION = 2

export class RodGymDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>
  exercises!: EntityTable<Exercise, 'id'>
  dayTemplates!: EntityTable<DayTemplate, 'id'>
  templateExercises!: EntityTable<TemplateExercise, 'id'>
  weeklySplit!: Table<WeeklySplitEntry, number>
  trainingBlocks!: EntityTable<TrainingBlock, 'id'>
  plannedDays!: Table<PlannedDay, string>
  workoutSessions!: EntityTable<WorkoutSession, 'id'>
  setLogs!: EntityTable<SetLog, 'id'>
  cardioLogs!: EntityTable<CardioLog, 'id'>
  waterLogs!: EntityTable<WaterLog, 'id'>
  medications!: EntityTable<Medication, 'id'>
  medicationDoses!: EntityTable<MedicationDose, 'id'>

  constructor(name = 'rodgym') {
    super(name)
    this.version(1).stores({
      profile: 'id',
      exercises: 'id, muscleGroup, name',
      dayTemplates: 'id',
      templateExercises: 'id, dayTemplateId, exerciseId',
      weeklySplit: 'weekday',
      trainingBlocks: 'id, startDate',
      plannedDays: 'date',
      workoutSessions: 'id, date, dayTemplateId',
      setLogs: 'id, sessionId, exerciseId',
      cardioLogs: 'id, sessionId',
    })
    // v2 (salud): solo añade tablas; los datos de la v1 no se tocan.
    this.version(SCHEMA_VERSION).stores({
      waterLogs: 'id, date, at',
      medications: 'id',
      medicationDoses: 'id, medicationId, date',
    })
  }
}

/** Nombres de todas las tablas (orden usado por la copia de seguridad). */
export const TABLE_NAMES = [
  'profile',
  'exercises',
  'dayTemplates',
  'templateExercises',
  'weeklySplit',
  'trainingBlocks',
  'plannedDays',
  'workoutSessions',
  'setLogs',
  'cardioLogs',
  'waterLogs',
  'medications',
  'medicationDoses',
] as const
export type TableName = (typeof TABLE_NAMES)[number]

/**
 * Avisa cuando otra pestaña impide abrir la base de datos o cuando pide cambiar su versión.
 * No sustituye a Dexie: en `versionchange` sigue cerrando la conexión por su cuenta.
 */
export function watchDbEvents(database: RodGymDB): void {
  let blockedToast: number | undefined
  database.on('blocked', () => {
    blockedToast = toast('Cierra las otras pestañas o ventanas de RodSalud para continuar', { persistent: true })
  })
  database.on(
    'ready',
    () => {
      if (blockedToast !== undefined) dismissToast(blockedToast)
      blockedToast = undefined
    },
    true,
  )
  // No debe devolver false: eso anularía el cierre que hace Dexie.
  database.on('versionchange', (event) => {
    // Sin versión nueva es un borrado de la base de datos, no una actualización.
    if (!event.newVersion) return
    toast('Hay una versión nueva de los datos', {
      action: { label: 'Recargar', onClick: () => window.location.reload() },
    })
  })
}

export const db = new RodGymDB()
watchDbEvents(db)

export const newId = (): string => crypto.randomUUID()

/** Pide al navegador que no borre los datos si falta espacio. */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false
  try {
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
