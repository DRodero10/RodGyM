import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  APK_URL,
  CHECK_INTERVAL,
  createUpdater,
  failureMessage,
  isNewer,
  parseReleaseVersion,
  RELEASE_API,
  shouldCheck,
  STORAGE_KEY,
  TIMEOUT,
  VERSION_URL,
  type UpdaterDeps,
} from './updates'

const notes = (versionCode: number, summary = 'Arregla el calendario') =>
  `Último APK de main.\n\nCambios: ${summary}\nFecha: 2026-12-28\n\n<!-- rodgym-version: {"versionCode":${versionCode},"versionName":"1.0.0"} -->`

type Reply = { status: number; data: unknown }

const response = (status: number, body?: string): Reply => ({ status, data: { body } })

/** version.json llega como texto (application/octet-stream). */
const versionJson = (versionCode: number): Reply => ({
  status: 200,
  data: JSON.stringify({ versionCode, versionName: '1.0.0', summary: 'Nuevo "Inicio"', date: '2026-12-29' }),
})

/** Falla el HTTP nativo, como CapacitorHttp: `code` es la excepción de Java. */
const nativeError = (code: string) => Promise.reject(Object.assign(new Error(code), { code }))

const isVersionUrl = (url: string) => url.startsWith(VERSION_URL)

function setup(options: { native?: boolean; installed?: number; get?: (url: string) => Promise<Reply> } = {}) {
  const memory = new Map<string, string>()
  const clock = { now: 1_000_000_000 }
  let resume = () => {}
  const deps = {
    isNative: () => options.native ?? true,
    getInfo: vi.fn(async () => ({ version: '1.0.0', build: String(options.installed ?? 10) })),
    onResume: vi.fn(async (listener: () => void) => void (resume = listener)),
    get: vi.fn<UpdaterDeps['get']>(options.get ?? (async (url) => (isVersionUrl(url) ? versionJson(12) : response(200, notes(12))))),
    storage: () => ({
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => void memory.set(k, v),
    }),
    now: () => clock.now,
    open: vi.fn(),
  } satisfies UpdaterDeps
  const updater = createUpdater(deps)
  return { updater, deps, clock, memory, resume: () => resume() }
}

const settle = () => new Promise((r) => setTimeout(r, 0))

afterEach(() => vi.useRealTimers())

describe('parseReleaseVersion', () => {
  it('lee el marcador y el resumen', () => {
    expect(parseReleaseVersion(notes(12))).toEqual({
      versionCode: 12,
      versionName: '1.0.0',
      summary: 'Arregla el calendario',
    })
  })

  it('admite CRLF y manda el último marcador', () => {
    const tricky = notes(12, '<!-- rodgym-version: {"versionCode":999,"versionName":"9"} -->').replaceAll('\n', '\r\n')
    expect(parseReleaseVersion(tricky)?.versionCode).toBe(12)
  })

  it('devuelve null si no hay marcador válido', () => {
    for (const body of [
      undefined,
      null,
      'Último APK de main (compilación 3).',
      '<!-- rodgym-version: {mal} -->',
      '<!-- rodgym-version: {"versionCode":"12","versionName":"1.0.0"} -->',
      '<!-- rodgym-version: {"versionCode":12} -->',
    ])
      expect(parseReleaseVersion(body)).toBeNull()
  })
})

describe('isNewer y shouldCheck', () => {
  it('solo es nueva con un versionCode mayor', () => {
    expect(isNewer({ versionCode: 11 }, { versionCode: 10 })).toBe(true)
    expect(isNewer({ versionCode: 10 }, { versionCode: 10 })).toBe(false)
    expect(isNewer({ versionCode: 9 }, { versionCode: 10 })).toBe(false)
  })

  it('el intervalo es de 15 minutos', () => {
    expect(CHECK_INTERVAL).toBe(15 * 60 * 1000)
  })

  it('espera 15 min entre comprobaciones, salvo a mano', () => {
    const now = 10 * CHECK_INTERVAL
    expect(shouldCheck(null, now, false)).toBe(true)
    expect(shouldCheck(now - CHECK_INTERVAL + 1, now, false)).toBe(false)
    expect(shouldCheck(now - CHECK_INTERVAL, now, false)).toBe(true)
    expect(shouldCheck(now, now, true)).toBe(true)
    expect(shouldCheck(now + 1000, now, false)).toBe(true)
  })
})

describe('en la web', () => {
  it('no pide la versión, no escucha ni hace peticiones', async () => {
    const { updater, deps } = setup({ native: false })
    await updater.start()
    expect(await updater.check(true)).toBe('skipped')
    expect(deps.getInfo).not.toHaveBeenCalled()
    expect(deps.onResume).not.toHaveBeenCalled()
    expect(deps.get).not.toHaveBeenCalled()
    expect(updater.getState()).toEqual({ installed: null, update: null })
  })
})

describe('en la app', () => {
  it('ofrece la versión de version.json sin tocar la API', async () => {
    const { updater, deps, clock } = setup()
    await updater.start()
    expect(updater.getState().installed).toEqual({ versionCode: 10, versionName: '1.0.0' })
    expect(updater.getState().update).toEqual({ versionCode: 12, versionName: '1.0.0', summary: 'Nuevo "Inicio"' })
    expect(deps.get.mock.calls).toEqual([[`${VERSION_URL}?t=${clock.now}`, {}]])
  })

  it('admite version.json ya convertido a objeto', async () => {
    const { updater } = setup({ get: async () => ({ status: 200, data: { versionCode: 11, versionName: '1.1.0' } }) })
    expect(await updater.check(true)).toBe('update')
    expect(updater.getState().update).toEqual({ versionCode: 11, versionName: '1.1.0', summary: '' })
  })

  it.each([
    ['redirección sin seguir', async () => ({ status: 302, data: '' })],
    ['404', async () => ({ status: 404, data: 'Not Found' })],
    ['403', async () => ({ status: 403, data: '' })],
    ['JSON inválido', async () => ({ status: 200, data: '{mal' })],
    ['sin versión', async () => ({ status: 200, data: '{"versionCode":"12"}' })],
    ['fallo de red', () => nativeError('SSLHandshakeException')],
    ['tiempo agotado', () => nativeError('SocketTimeoutException')],
  ])('si version.json falla (%s) usa la API', async (_name, primary: () => Promise<Reply>) => {
    const { updater, deps } = setup({ get: async (url) => (isVersionUrl(url) ? primary() : response(200, notes(12))) })
    expect(await updater.check(true)).toBe('update')
    expect(deps.get.mock.calls[1]).toEqual([RELEASE_API, { Accept: 'application/vnd.github+json' }])
    expect(updater.failureMessage()).toBeNull()
  })

  it.each([
    ['403', async () => response(403), { reason: 'limit' }],
    ['429', async () => response(429), { reason: 'limit' }],
    ['HTTP 500', async () => response(500), { reason: 'http', status: 500 }],
    ['sin marcador', async () => response(200, 'nada'), { reason: 'no-version' }],
    ['JSON inválido', async () => ({ status: 200, data: '<html>' }), { reason: 'no-version' }],
    ['sin conexión', () => nativeError('UnknownHostException'), { reason: 'offline' }],
    ['tiempo agotado', () => nativeError('SocketTimeoutException'), { reason: 'timeout' }],
    ['otro fallo', () => nativeError('SSLException'), { reason: 'other', detail: 'SSLException' }],
  ] as const)('dice el motivo: %s', async (_name, get: () => Promise<Reply>, failure) => {
    const { updater } = setup({ get })
    expect(await updater.check(true)).toBe('failed')
    expect(updater.failureMessage()).toBe(failureMessage(failure))
  })

  it('el mensaje del límite y el del error HTTP', () => {
    expect(failureMessage({ reason: 'limit' })).toBe(
      'GitHub ha limitado las consultas desde tu red; prueba con wifi o en un rato.',
    )
    expect(failureMessage({ reason: 'http', status: 502 })).toContain('HTTP 502')
  })

  it('no ofrece una igual o anterior', async () => {
    for (const installed of [12, 13]) {
      const { updater } = setup({ installed })
      await updater.start()
      expect(updater.getState().update).toBeNull()
      expect(await updater.check(true)).toBe('latest')
    }
  })

  it('al reanudar respeta los 15 min', async () => {
    const { updater, deps, clock, resume } = setup()
    await updater.start()
    resume()
    await settle()
    expect(deps.get).toHaveBeenCalledTimes(1)
    clock.now += CHECK_INTERVAL
    resume()
    await settle()
    expect(deps.get).toHaveBeenCalledTimes(2)
  })

  it('"Más tarde" dura toda la sesión, pero no al reabrir', async () => {
    const { updater, deps, clock, resume } = setup()
    await updater.start()
    updater.dismiss()
    expect(updater.getState().update).toBeNull()
    // Varias reanudaciones pasado el intervalo: comprueba, pero no vuelve a avisar.
    for (const calls of [2, 3, 4]) {
      clock.now += CHECK_INTERVAL
      resume()
      await settle()
      expect(deps.get).toHaveBeenCalledTimes(calls)
      expect(updater.getState().update).toBeNull()
    }

    // Reabrir antes de 15 min: sale de lo guardado, sin otra petición.
    const reopened = createUpdater(deps)
    await reopened.start()
    expect(reopened.getState().update?.versionCode).toBe(12)
    expect(deps.get).toHaveBeenCalledTimes(4)
  })

  it('buscar a mano recupera el aviso pospuesto', async () => {
    const { updater } = setup()
    await updater.start()
    updater.dismiss()
    expect(await updater.check(true)).toBe('update')
    expect(updater.getState().update?.versionCode).toBe(12)
  })

  it('una versión aún más nueva vuelve a avisar', async () => {
    let code = 12
    const { updater, clock } = setup({ get: async () => versionJson(code) })
    await updater.start()
    updater.dismiss()
    code = 13
    clock.now += CHECK_INTERVAL
    await updater.check()
    expect(updater.getState().update?.versionCode).toBe(13)
  })

  it('ya instalada la versión guardada, no avisa', async () => {
    const { updater, deps } = setup()
    await updater.start()
    deps.getInfo.mockResolvedValue({ version: '1.0.0', build: '12' })
    const reopened = createUpdater(deps)
    await reopened.start()
    expect(reopened.getState().update).toBeNull()
  })

  it.each([403, 429])('con %i no muestra nada y espera 15 min', async (status) => {
    const { updater, deps } = setup({ get: async () => response(status) })
    await updater.start()
    expect(updater.getState().update).toBeNull()
    expect(await updater.check()).toBe('skipped')
    expect(deps.get).toHaveBeenCalledTimes(2)
  })

  it('sin red no muestra nada y lo reintenta luego', async () => {
    const { updater, deps, memory } = setup({ get: () => nativeError('UnknownHostException') })
    await updater.start()
    expect(updater.getState().update).toBeNull()
    expect(memory.has(STORAGE_KEY)).toBe(false)
    expect(await updater.check()).toBe('failed')
    expect(deps.get).toHaveBeenCalledTimes(4)
  })

  it('abandona cada petición a los 8 s', async () => {
    vi.useFakeTimers()
    const { updater, deps } = setup({ get: () => new Promise<Reply>(() => {}) })
    const result = updater.check()
    await vi.advanceTimersByTimeAsync(TIMEOUT - 1)
    expect(deps.get).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(deps.get).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(TIMEOUT)
    expect(await result).toBe('failed')
    expect(updater.failureMessage()).toBe(failureMessage({ reason: 'timeout' }))
  })

  it('aguanta un almacenamiento roto', async () => {
    const { deps } = setup()
    const updater = createUpdater({
      ...deps,
      storage: () => {
        throw new Error('sin almacenamiento')
      },
    })
    await updater.start()
    expect(updater.getState().update?.versionCode).toBe(12)
  })

  it('"Descargar" abre la URL del APK', async () => {
    const { updater, deps } = setup()
    updater.download()
    expect(deps.open).toHaveBeenCalledWith(APK_URL)
  })
})
