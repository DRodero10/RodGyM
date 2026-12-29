/**
 * Tema claro/oscuro. La preferencia vive en localStorage para que el script de index.html pueda
 * aplicarla antes de pintar; lo que haga aquí tiene que coincidir con él.
 */
import { applyNativeTheme } from './native'

export type ThemePref = 'light' | 'dark' | 'system'
export type Theme = 'light' | 'dark'

export const THEME_KEY = 'rodgym:tema'
/** --bg de cada tema en src/index.css. */
export const BACKGROUND: Record<Theme, string> = { light: '#f4f5f1', dark: '#0e120f' }

const DARK_QUERY = '(prefers-color-scheme: dark)'
const listeners = new Set<() => void>()

export function themePref(): ThemePref {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    return saved === 'dark' || saved === 'system' ? saved : 'light'
  } catch {
    return 'light'
  }
}

export const resolveTheme = (pref: ThemePref, systemDark: boolean): Theme =>
  pref === 'system' ? (systemDark ? 'dark' : 'light') : pref

function apply(): void {
  const theme = resolveTheme(themePref(), window.matchMedia(DARK_QUERY).matches)
  const meta = (name: string, content: string) => document.querySelector(`meta[name="${name}"]`)?.setAttribute('content', content)
  document.documentElement.dataset.theme = theme
  meta('theme-color', BACKGROUND[theme])
  meta('color-scheme', theme)
  // iOS (PWA): texto de la barra de estado legible sobre cada fondo.
  meta('apple-mobile-web-app-status-bar-style', theme === 'dark' ? 'black-translucent' : 'default')
  applyNativeTheme(theme === 'dark', BACKGROUND[theme])
}

export function setThemePref(pref: ThemePref): void {
  try {
    localStorage.setItem(THEME_KEY, pref)
  } catch {
    // Sin almacenamiento no se recuerda: se queda el tema por defecto.
  }
  apply()
  listeners.forEach((l) => l())
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Aplica el tema guardado y sigue al móvil (y a otras pestañas). */
export function setupTheme(): void {
  apply()
  window.matchMedia(DARK_QUERY).addEventListener('change', apply)
  window.addEventListener('storage', (e) => {
    if (e.key !== THEME_KEY) return
    apply()
    listeners.forEach((l) => l())
  })
}
