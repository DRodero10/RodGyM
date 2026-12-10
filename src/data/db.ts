import Dexie, { type EntityTable, type Table } from 'dexie'
import type {
  CardioLog,
  DayTemplate,
  Exercise,
  PlannedDay,
  Profile,
  SetLog,
  TemplateExercise,
  TrainingBlock,
  WeeklySplitEntry,
  WorkoutSession,
} from './types'

/** Versión del esquema de Dexie y del formato de copia de seguridad. */
export const SCHEMA_VERSION = 1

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

  constructor(name = 'rodgym') {
    super(name)
    this.version(SCHEMA_VERSION).stores({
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
] as const
export type TableName = (typeof TABLE_NAMES)[number]

export const db = new RodGymDB()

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
