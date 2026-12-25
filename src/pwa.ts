import { registerSW } from 'virtual:pwa-register'
import { toast } from './ui/toastStore'

const HOUR = 60 * 60 * 1000

/**
 * Registra el service worker. Una versión nueva se queda en espera y se ofrece con un aviso:
 * así el código no cambia mientras se usa la app.
 */
export function setupPwa(): void {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      toast('Hay una versión nueva', {
        action: {
          label: 'Actualizar',
          onClick: () => {
            // Si el navegador no avisa del relevo (primera visita, otra pestaña ya actualizó), se recarga igualmente.
            const reload = () => window.location.reload()
            navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true })
            setTimeout(reload, 4000)
            void updateSW(true)
          },
        },
      })
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return
      // Sin conexión, update() falla: se reintenta en la próxima ocasión.
      const check = () => void registration.update().catch(() => {})
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
      setInterval(check, HOUR)
    },
  })
}
