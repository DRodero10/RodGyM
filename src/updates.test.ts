import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  APK_URL,
  CHECK_INTERVAL,
  createUpdater,
  isNewer,
  parseReleaseVersion,
  RELEASE_API,
  shouldCheck,
  STORAGE_KEY,
  TIMEOUT,
  type UpdaterDeps,
} from './updates'

const notes = (versionCode: number, summary = 'Arregla el calendario') =>
  `Último APK de main.\n\nCambios: ${summary}\nFecha: 2026-12-28\n\n<!-- rodgym-version: {"versionCode":${versionCode},"versionName":"1.0.0"} -->`

const response = (status: number, body?: string) => new Response(JSON.stringify({ body }), { status })

function setup(options: { native?: boolean; installed?: number; fetch?: () => Promise<Response> } = {}) {
  const memory = new Map<string, string>()
  const clock = { now: 1_000_000_000 }
  let resume = () => {}
  const deps = {
    isNative: () => options.native ?? true,
    getInfo: vi.fn(async () => ({ version: '1.0.0', build: String(options.installed ?? 10) })),
    onResume: vi.fn(async (listener: () => void) => void (resume = listener)),
    fetch: vi.fn<typeof fetch>(options.fetch ?? (async () => response(200, notes(12)))),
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
    expect(deps.fetch).not.toHaveBeenCalled()
    expect(updater.getState()).toEqual({ installed: null, update: null })
  })
})

describe('en la app', () => {
  it('ofrece la versión nueva y pide solo con Accept', async () => {
    const { updater, deps } = setup()
    await updater.start()
    expect(updater.getState().installed).toEqual({ versionCode: 10, versionName: '1.0.0' })
    expect(updater.getState().update?.versionCode).toBe(12)
    const [url, init] = deps.fetch.mock.calls[0]!
    expect(url).toBe(RELEASE_API)
    expect(init?.headers).toEqual({ Accept: 'application/vnd.github+json' })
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
    expect(deps.fetch).toHaveBeenCalledTimes(1)
    clock.now += CHECK_INTERVAL
    resume()
    await settle()
    expect(deps.fetch).toHaveBeenCalledTimes(2)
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
      expect(deps.fetch).toHaveBeenCalledTimes(calls)
      expect(updater.getState().update).toBeNull()
    }

    // Reabrir antes de 15 min: sale de lo guardado, sin otra petición.
    const reopened = createUpdater(deps)
    await reopened.start()
    expect(reopened.getState().update?.versionCode).toBe(12)
    expect(deps.fetch).toHaveBeenCalledTimes(4)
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
    const { updater, clock } = setup({ fetch: async () => response(200, notes(code)) })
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
    const { updater, deps } = setup({ fetch: async () => response(status) })
    await updater.start()
    expect(updater.getState().update).toBeNull()
    expect(await updater.check()).toBe('skipped')
    expect(deps.fetch).toHaveBeenCalledTimes(1)
  })

  it('sin red no muestra nada y lo reintenta luego', async () => {
    const { updater, deps, memory } = setup({ fetch: () => Promise.reject(new TypeError('Failed to fetch')) })
    await updater.start()
    expect(updater.getState().update).toBeNull()
    expect(memory.has(STORAGE_KEY)).toBe(false)
    expect(await updater.check()).toBe('failed')
    expect(deps.fetch).toHaveBeenCalledTimes(2)
  })

  it('abandona a los 8 s', async () => {
    vi.useFakeTimers()
    const { updater, deps } = setup()
    deps.fetch.mockImplementation(
      (_url, init) =>
        new Promise((_, reject) => init!.signal!.addEventListener('abort', () => reject(new Error('abort')))),
    )
    const result = updater.check()
    await vi.advanceTimersByTimeAsync(TIMEOUT - 1)
    expect(deps.fetch.mock.calls[0]![1]!.signal!.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(await result).toBe('failed')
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
