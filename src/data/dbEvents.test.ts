import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dismissToast, getToasts } from '../ui/toastStore'
import { RodGymDB, watchDbEvents } from './db'

const messages = () => getToasts().map((t) => t.message)

const openRaw = (name: string, version: number) =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, version)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

describe('avisos de la base de datos', () => {
  beforeEach(() => {
    for (const t of getToasts()) dismissToast(t.id)
  })

  it('avisa si la apertura queda bloqueada y quita el aviso al abrir', async () => {
    const old = await openRaw('bloqueada', 1)
    const database = new RodGymDB('bloqueada')
    watchDbEvents(database)
    const opening = database.open()
    await vi.waitFor(() => expect(messages()).toEqual(['Cierra las otras pestañas o ventanas de RodSalud para continuar']))
    old.close()
    await opening
    expect(messages()).toEqual([])
    database.close()
  })

  it('cierra la conexión y avisa si otra pestaña sube la versión', async () => {
    const database = new RodGymDB('versionada')
    watchDbEvents(database)
    await database.open()
    const newer = await openRaw('versionada', 999)
    expect(database.isOpen()).toBe(false)
    expect(messages()).toEqual(['Hay una versión nueva de los datos'])
    newer.close()
  })
})
