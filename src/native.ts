/** Comportamiento propio de la app Android (Capacitor). En la web no hace nada. */
import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core'

/** Botón atrás de Android: en Inicio sale de la app; en el resto, vuelve atrás. */
export function handleBack(exit: () => void): void {
  const path = window.location.hash.replace(/^#/, '').split('?')[0]
  if (path === '' || path === '/') return exit()
  // React Router guarda la posición en el historial: 0 es la primera pantalla abierta.
  const { idx } = (window.history.state ?? {}) as { idx?: number }
  if (idx && idx > 0) window.history.back()
  // Privacidad sin historial: la abrió Health Connect en su propia pantalla, que se cierra.
  else if (path === '/privacidad') exit()
  else window.location.replace('#/')
}

export function setupNative(): void {
  if (!Capacitor.isNativePlatform()) return

  void import('@capacitor/app').then(({ App }) =>
    App.addListener('backButton', () => handleBack(() => void App.exitApp())),
  )
}

/** Plugin propio (AppThemePlugin.java): fondo del WebView, de la ventana y de la barra de navegación. */
const AppTheme = registerPlugin<{ apply(options: { color: string }): Promise<void> }>('AppTheme')

let themeQueue: Promise<void> = Promise.resolve()

/** Barras del sistema y fondo nativo a juego con el tema. Los cambios se aplican en orden. */
export function applyNativeTheme(dark: boolean, color: string): void {
  if (!Capacitor.isNativePlatform()) return
  themeQueue = themeQueue
    .then(async () => {
      const { StatusBar, Style } = await import('@capacitor/status-bar')
      // DARK = iconos claros sobre fondo oscuro; LIGHT, al revés. SystemBars cubre estado y navegación.
      await SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light })
      await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light })
      // Solo tiene efecto en Android 14 o anterior.
      await StatusBar.setBackgroundColor({ color })
      // Al final: SystemBars repone el fondo de la ventana del tema de Android.
      await AppTheme.apply({ color })
    })
    .catch((e: unknown) => console.warn('No se pudo aplicar el tema nativo', e))
}

export function hideSplash(): void {
  if (!Capacitor.isNativePlatform()) return
  void import('@capacitor/splash-screen').then(({ SplashScreen }) => SplashScreen.hide())
}
