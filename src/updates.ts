/**
 * Aviso de APK nuevo (solo en la app Android; la web se actualiza con su service worker).
 * La fuente es la release "ultima" de GitHub, que publica .github/workflows/android.yml.
 */
import { Capacitor } from '@capacitor/core'

export const RELEASE_API = 'https://api.github.com/repos/DRodero10/RodGyM/releases/tags/ultima'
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

/** Lee de las notas de la release el marcador `<!-- rodgym-version: {…} -->` y la línea "Cambios:". */
export function parseReleaseVersion(body: unknown): Release | null {
  if (typeof body !== 'string') return null
  // El último marcador: el título del commit va antes y podría contener uno.
  const json = [...body.matchAll(/<!--\s*rodgym-version:\s*(\{.*?\})\s*-->/g)].at(-1)?.[1]
  if (!json) return null
  try {
    const { versionCode, versionName } = JSON.parse(json) as Partial<Release>
    if (!Number.isSafeInteger(versionCode) || versionCode! <= 0) return null
    if (typeof versionName !== 'string' || !versionName) return null
    const summary = /^Cambios:[ \t]*(.*)$/m.exec(body)?.[1]?.trim() ?? ''
    return { versionCode: versionCode!, versionName, summary }
  } catch {
    return null
  }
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
  fetch: typeof fetch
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

  const request = async (): Promise<CheckResult> => {
    const installed = await installedVersion()
    if (!installed) return 'failed'
    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), TIMEOUT)
    try {
      const res = await deps.fetch(RELEASE_API, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
        signal: abort.signal,
      })
      if (!res.ok) {
        // 403/429 es el límite de la API: se respeta esperando otros 15 min.
        if (res.status === 403 || res.status === 429 || res.status === 404) save({ ...load(), lastCheck: deps.now() })
        return 'failed'
      }
      const found = parseReleaseVersion(((await res.json()) as { body?: unknown } | null)?.body)
      save({ lastCheck: deps.now(), release: found ?? load().release })
      if (!found) return 'failed'
      release = found
      publish()
      return isNewer(found, installed) ? 'update' : 'latest'
    } catch {
      // Sin conexión o sin respuesta a tiempo: se volverá a intentar en la próxima ocasión.
      return 'failed'
    } finally {
      clearTimeout(timer)
    }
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
  fetch: (input, init) => fetch(input, init),
  storage: () => localStorage,
  now: () => Date.now(),
  // Una URL ajena a la app no se carga en el WebView: Capacitor la abre en el navegador del sistema.
  open: (url) => void window.open(url, '_blank'),
})

export function setupUpdates(): void {
  void updater.start()
}
