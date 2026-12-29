/**
 * Aviso de APK nuevo (solo en la app Android; la web se actualiza con su service worker).
 * La fuente es la release "ultima" de GitHub, que publica .github/workflows/android.yml:
 * primero su asset version.json (sin límite de consultas) y, si falla, la API.
 * Se pide con HTTP nativo (CapacitorHttp), sin CORS ni WebView.
 */
import { Capacitor, CapacitorHttp } from '@capacitor/core'

export const RELEASE_API = 'https://api.github.com/repos/DRodero10/RodGyM/releases/tags/ultima'
export const VERSION_URL = 'https://github.com/DRodero10/RodGyM/releases/download/ultima/version.json'
export const APK_URL = 'https://github.com/DRodero10/RodGyM/releases/download/ultima/rodgym.apk'
export const CHECK_INTERVAL = 15 * 60 * 1000
export const TIMEOUT = 8000
export const STORAGE_KEY = 'rodgym:actualizacion'

export interface Release {
  versionCode: number
  versionName: string
  /** Título del último cambio; vacío si las notas no lo traen. */
  summary: string
}

export interface Installed {
  versionCode: number
  versionName: string
}

/** Por qué no se ha podido comprobar. */
export type Failure =
  | { reason: 'offline' | 'timeout' | 'limit' | 'no-version' }
  | { reason: 'http'; status: number }
  | { reason: 'other'; detail: string }

export function failureMessage(failure: Failure): string {
  switch (failure.reason) {
    case 'offline':
      return 'Sin conexión.'
    case 'timeout':
      return 'Se ha agotado el tiempo de espera.'
    case 'limit':
      return 'GitHub ha limitado las consultas desde tu red; prueba con wifi o en un rato.'
    case 'no-version':
      return 'La respuesta no trae ninguna versión.'
    case 'http':
      return `GitHub ha respondido con un error (HTTP ${failure.status}).`
    case 'other':
      return `Fallo al consultar (${failure.detail}).`
  }
}

/** El HTTP nativo pone en `code` la clase de la excepción de Java. */
function thrownFailure(error: unknown): Failure {
  const code = (error as { code?: unknown } | null)?.code
  if (code === 'SocketTimeoutException') return { reason: 'timeout' }
  if (code === 'UnknownHostException' || code === 'ConnectException' || code === 'SocketException') return { reason: 'offline' }
  return { reason: 'other', detail: typeof code === 'string' && code ? code : 'error desconocido' }
}

/** El cuerpo llega como texto o ya convertido, según el Content-Type. */
function parseData(data: unknown): Record<string, unknown> | null {
  try {
    const value: unknown = typeof data === 'string' ? JSON.parse(data) : data
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function toRelease(data: unknown): Release | null {
  const { versionCode, versionName, summary } = parseData(data) ?? {}
  if (typeof versionCode !== 'number' || !Number.isSafeInteger(versionCode) || versionCode <= 0) return null
  if (typeof versionName !== 'string' || !versionName) return null
  return { versionCode, versionName, summary: typeof summary === 'string' ? summary.trim() : '' }
}

/** Lee de las notas de la release el marcador `<!-- rodgym-version: {…} -->` y la línea "Cambios:". */
export function parseReleaseVersion(body: unknown): Release | null {
  if (typeof body !== 'string') return null
  // El último marcador: el título del commit va antes y podría contener uno.
  const json = [...body.matchAll(/<!--\s*rodgym-version:\s*(\{.*?\})\s*-->/g)].at(-1)?.[1]
  if (!json) return null
  const summary = /^Cambios:[ \t]*(.*)$/m.exec(body)?.[1] ?? ''
  const release = toRelease(json)
  return release && { ...release, summary: summary.trim() }
}

export function isNewer(remote: { versionCode: number }, installed: { versionCode: number }): boolean {
  return remote.versionCode > installed.versionCode
}

/** Como máximo una comprobación cada 15 min, salvo que se pida a mano. */
export function shouldCheck(lastCheck: number | null, now: number, force: boolean): boolean {
  // Una marca en el futuro (se cambió el reloj) no bloquea.
  return force || lastCheck === null || lastCheck > now || now - lastCheck >= CHECK_INTERVAL
}

export interface UpdaterDeps {
  isNative: () => boolean
  getInfo: () => Promise<{ version: string; build: string }>
  onResume: (listener: () => void) => Promise<unknown>
  get: (url: string, headers: Record<string, string>) => Promise<{ status: number; data: unknown }>
  storage: () => Pick<Storage, 'getItem' | 'setItem'>
  now: () => number
  open: (url: string) => void
}

export interface UpdateState {
  installed: Installed | null
  /** Versión que hay que ofrecer; null si no hay o se ha pospuesto. */
  update: Release | null
}

export type CheckResult = 'update' | 'latest' | 'skipped' | 'failed'

/** Lo último que se supo: así el aviso vuelve al reabrir la app sin gastar otra petición. */
interface Saved {
  lastCheck: number | null
  release: Release | null
}

export function createUpdater(deps: UpdaterDeps) {
  let state: UpdateState = { installed: null, update: null }
  let release: Release | null = null
  /** versionCode pospuesto con "Más tarde". Solo en memoria: vuelve al reabrir la app. */
  let dismissed: number | null = null
  let pending: Promise<CheckResult> | null = null
  let failure: Failure | null = null
  let started = false
  const listeners = new Set<() => void>()

  const publish = (installed = state.installed) => {
    const show = installed && release && isNewer(release, installed) && release.versionCode !== dismissed
    state = { installed, update: show ? release : null }
    listeners.forEach((l) => l())
  }

  const load = (): Saved => {
    try {
      const saved = JSON.parse(deps.storage().getItem(STORAGE_KEY) ?? 'null') as Saved | null
      return {
        lastCheck: typeof saved?.lastCheck === 'number' ? saved.lastCheck : null,
        release: saved?.release ?? null,
      }
    } catch {
      return { lastCheck: null, release: null }
    }
  }

  const save = (saved: Saved) => {
    try {
      deps.storage().setItem(STORAGE_KEY, JSON.stringify(saved))
    } catch {
      // Sin almacenamiento solo se pierde el límite de 15 min.
    }
  }

  const installedVersion = async (): Promise<Installed | null> => {
    if (state.installed) return state.installed
    try {
      const { version, build } = await deps.getInfo()
      const installed = { versionCode: Number(build), versionName: version }
      if (!Number.isSafeInteger(installed.versionCode)) return null
      publish(installed)
      return installed
    } catch {
      return null
    }
  }

  /** GET con plazo total: el nativo solo limita la conexión y cada lectura. */
  const get = async (url: string, headers: Record<string, string>) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject({ code: 'SocketTimeoutException' }), TIMEOUT)
    })
    try {
      return await Promise.race([deps.get(url, headers), late])
    } finally {
      clearTimeout(timer)
    }
  }

  const ask = async (
    url: string,
    headers: Record<string, string>,
    read: (data: unknown) => Release | null,
  ): Promise<Release | Failure> => {
    try {
      const { status, data } = await get(url, headers)
      if (status === 403 || status === 429) return { reason: 'limit' }
      if (status < 200 || status >= 300) return { reason: 'http', status }
      return read(data) ?? { reason: 'no-version' }
    } catch (error) {
      return thrownFailure(error)
    }
  }

  const request = async (): Promise<CheckResult> => {
    failure = null
    const installed = await installedVersion()
    if (!installed) {
      failure = { reason: 'other', detail: 'no se conoce la versión instalada' }
      return 'failed'
    }
    let found = await ask(`${VERSION_URL}?t=${deps.now()}`, {}, toRelease)
    if ('reason' in found)
      found = await ask(RELEASE_API, { Accept: 'application/vnd.github+json' }, (data) =>
        parseReleaseVersion(parseData(data)?.body),
      )
    if ('reason' in found) {
      failure = found
      // Si GitHub ha contestado (límite, error o sin versión) se esperan otros 15 min.
      // Sin conexión o sin respuesta a tiempo se vuelve a intentar en la próxima ocasión.
      const answered =
        found.reason === 'limit' || found.reason === 'no-version' || (found.reason === 'http' && found.status === 404)
      if (answered) save({ ...load(), lastCheck: deps.now() })
      return 'failed'
    }
    save({ lastCheck: deps.now(), release: found })
    release = found
    publish()
    return isNewer(found, installed) ? 'update' : 'latest'
  }

  const check = async (force = false): Promise<CheckResult> => {
    if (!deps.isNative()) return 'skipped'
    if (force) dismissed = null
    if (!shouldCheck(load().lastCheck, deps.now(), force)) return 'skipped'
    pending ??= request().finally(() => (pending = null))
    const result = await pending
    // La petición en curso pudo empezar antes de quitar "Más tarde".
    if (force) publish()
    return result
  }

  return {
    check,
    getState: () => state,
    /** Motivo de la última comprobación fallida; null si fue bien. */
    failureMessage: () => failure && failureMessage(failure),
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    dismiss() {
      dismissed = state.update?.versionCode ?? dismissed
      publish()
    },
    download: () => deps.open(APK_URL),
    async start() {
      if (!deps.isNative() || started) return
      started = true
      void deps.onResume(() => void check()).catch(() => {})
      release = load().release
      if (await installedVersion()) publish()
      await check()
    },
  }
}

// @capacitor/app se carga bajo demanda. No se devuelve `App` desde una promesa: el proxy del plugin parece "thenable".
export const updater = createUpdater({
  isNative: () => Capacitor.isNativePlatform(),
  getInfo: async () => {
    const { App } = await import('@capacitor/app')
    return App.getInfo()
  },
  onResume: async (listener) => {
    const { App } = await import('@capacitor/app')
    await App.addListener('resume', listener)
  },
  get: (url, headers) => CapacitorHttp.get({ url, headers, connectTimeout: TIMEOUT, readTimeout: TIMEOUT }),
  storage: () => localStorage,
  now: () => Date.now(),
  // Una URL ajena a la app no se carga en el WebView: Capacitor la abre en el navegador del sistema.
  open: (url) => void window.open(url, '_blank'),
})

export function setupUpdates(): void {
  void updater.start()
}
