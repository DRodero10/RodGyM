import { db as defaultDb, SCHEMA_VERSION, TABLE_NAMES, type RodGymDB, type TableName } from './db'
import type { Profile } from './types'

export interface BackupFile {
  app: 'RodGyM'
  schemaVersion: number
  exportedAt: string
  data: Record<TableName, unknown[]>
}

/** Exporta toda la base de datos a un objeto serializable en JSON. */
export async function exportData(db: RodGymDB = defaultDb): Promise<BackupFile> {
  const data = {} as Record<TableName, unknown[]>
  await db.transaction('r', db.tables, async () => {
    for (const name of TABLE_NAMES) data[name] = await db.table(name).toArray()
  })
  return { app: 'RodGyM', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data }
}

export async function exportJson(db: RodGymDB = defaultDb): Promise<string> {
  return JSON.stringify(await exportData(db), null, 2)
}

/** Tablas añadidas en la versión 2: las copias anteriores no las traen. */
const HEALTH_TABLES: readonly TableName[] = ['waterLogs', 'medications', 'medicationDoses']
const WATER_SETTINGS = [
  'waterGoalMl',
  'waterGlassMl',
  'waterBottleMl',
  'waterReminders',
  'waterIntervalMin',
  'waterFrom',
  'waterTo',
] as const satisfies readonly (keyof Profile)[]

/** Valida la estructura del archivo; lanza Error con mensaje en español si no es válido. */
export function parseBackup(input: string | unknown): BackupFile {
  let obj: unknown = input
  if (typeof input === 'string') {
    try {
      obj = JSON.parse(input)
    } catch {
      throw new Error('El archivo no es un JSON válido.')
    }
  }
  const b = obj as Partial<BackupFile> | null
  if (!b || typeof b !== 'object' || b.app !== 'RodGyM' || typeof b.data !== 'object' || !b.data) {
    throw new Error('El archivo no es una copia de seguridad de RodSalud.')
  }
  if (typeof b.schemaVersion !== 'number' || b.schemaVersion > SCHEMA_VERSION) {
    throw new Error('La copia es de una versión más nueva de la app.')
  }
  for (const name of TABLE_NAMES) {
    if (b.data[name] === undefined && b.schemaVersion < 2 && HEALTH_TABLES.includes(name)) continue
    if (!Array.isArray(b.data[name])) throw new Error(`Falta la tabla "${name}" en la copia.`)
  }
  return b as BackupFile
}

/**
 * Importa una copia: reemplaza los datos actuales, en una única transacción. Las tablas que la
 * copia no trae (copias anteriores al agua y las pastillas) se conservan, con los ajustes de agua.
 */
export async function importData(input: string | unknown, db: RodGymDB = defaultDb): Promise<void> {
  const backup = parseBackup(input)
  await db.transaction('rw', db.tables, async () => {
    const before = backup.schemaVersion < 2 ? await db.profile.get('me') : undefined
    for (const name of TABLE_NAMES) {
      const rows = backup.data[name]
      if (rows === undefined) continue
      const table = db.table(name)
      await table.clear()
      await table.bulkAdd(rows)
    }
    const water = Object.fromEntries(WATER_SETTINGS.flatMap((k) => (before?.[k] === undefined ? [] : [[k, before[k]]])))
    if (Object.keys(water).length > 0) {
      const profile = await db.profile.get('me')
      await db.profile.put({ ...(profile ?? { id: 'me', units: 'kg' }), ...water })
    }
  })
}
