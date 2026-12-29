import { beforeEach, describe, expect, it, vi } from 'vitest'

const native = vi.hoisted(() => ({ isNative: false, writeFile: vi.fn(), share: vi.fn() }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native.isNative } }))
vi.mock('@capacitor/filesystem', () => ({
  Filesystem: { writeFile: native.writeFile },
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
}))
vi.mock('@capacitor/share', () => ({ Share: { share: native.share } }))

import { dismissToast, getToasts } from '../../ui/toastStore'
import { downloadFile } from './download'

describe('downloadFile', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    for (const t of getToasts()) dismissToast(t.id)
    native.isNative = false
    native.writeFile.mockReset().mockResolvedValue({ uri: 'file:///cache/copia.json' })
    native.share.mockReset().mockResolvedValue({ activityType: '' })
  })

  it('en la web descarga con un enlace y no usa los plugins', async () => {
    const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() }
    vi.stubGlobal('document', { createElement: () => link, body: { appendChild: vi.fn() } })
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x')
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    await expect(downloadFile('copia.json', '{"a":1}')).resolves.toBe(true)

    expect(link).toMatchObject({ href: 'blob:x', download: 'copia.json' })
    expect(link.click).toHaveBeenCalledOnce()
    expect(await (create.mock.calls[0]![0] as Blob).text()).toBe('{"a":1}')
    expect(revoke).toHaveBeenCalledWith('blob:x')
    expect(native.writeFile).not.toHaveBeenCalled()
    expect(native.share).not.toHaveBeenCalled()
  })

  it('en la app escribe el archivo en la caché y abre el menú de compartir', async () => {
    native.isNative = true

    await expect(downloadFile('copia.json', '{"a":1}')).resolves.toBe(true)

    expect(native.writeFile).toHaveBeenCalledWith({
      path: 'copia.json',
      data: '{"a":1}',
      directory: 'CACHE',
      encoding: 'utf8',
    })
    expect(native.share).toHaveBeenCalledWith({
      title: 'Guardar copia de RodSalud',
      dialogTitle: 'Guardar copia de RodSalud',
      files: ['file:///cache/copia.json'],
    })
  })

  it('cerrar el menú de compartir no es un error: avisa de que no hay copia', async () => {
    native.isNative = true
    native.share.mockRejectedValue(new Error('Share canceled'))

    await expect(downloadFile('copia.json', '{}')).resolves.toBe(false)
    expect(getToasts().map((t) => t.message)).toEqual(['No se ha guardado la copia'])
  })

  it('propaga los demás errores', async () => {
    native.isNative = true
    native.writeFile.mockRejectedValue(new Error('Sin espacio'))

    await expect(downloadFile('copia.json', '{}')).rejects.toThrow('Sin espacio')
    expect(native.share).not.toHaveBeenCalled()
  })
})
