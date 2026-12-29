/** Comportamiento propio de la app Android (Capacitor). En la web no hace nada. */
import { Capacitor } from '@capacitor/core'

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
  // Style.Dark = iconos claros sobre fondo oscuro.
  void import('@capacitor/status-bar').then(({ StatusBar, Style }) => StatusBar.setStyle({ style: Style.Dark }))
}

export function hideSplash(): void {
  if (!Capacitor.isNativePlatform()) return
  void import('@capacitor/splash-screen').then(({ SplashScreen }) => SplashScreen.hide())
}
