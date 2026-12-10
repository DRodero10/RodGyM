import { db as defaultDb, SCHEMA_VERSION, TABLE_NAMES, type RodGymDB, type TableName } from './db'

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
    throw new Error('El archivo no es una copia de seguridad de RodGyM.')
  }
  if (typeof b.schemaVersion !== 'number' || b.schemaVersion > SCHEMA_VERSION) {
    throw new Error('La copia es de una versión más nueva de la app.')
  }
  for (const name of TABLE_NAMES) {
    if (!Array.isArray(b.data[name])) throw new Error(`Falta la tabla "${name}" en la copia.`)
  }
  return b as BackupFile
}

/** Importa una copia: reemplaza TODOS los datos actuales, en una única transacción. */
export async function importData(input: string | unknown, db: RodGymDB = defaultDb): Promise<void> {
  const backup = parseBackup(input)
  await db.transaction('rw', db.tables, async () => {
    for (const name of TABLE_NAMES) {
      const table = db.table(name)
      await table.clear()
      await table.bulkAdd(backup.data[name])
    }
  })
}
