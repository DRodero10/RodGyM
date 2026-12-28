import { Capacitor } from '@capacitor/core'
import { registerSW } from 'virtual:pwa-register'
import { dismissToast, getToasts, toast } from './ui/toastStore'

const HOUR = 60 * 60 * 1000
/** Si el navegador no avisa del relevo, se recarga igualmente pasado este tiempo. */
const RELOAD_TIMEOUT = 8000

const NEW_VERSION = 'Hay una versión nueva'
const UPDATED = 'La app se ha actualizado'

/**
 * Registra el service worker. Una versión nueva se queda en espera y se ofrece con un aviso:
 * así el código no cambia mientras se usa la app. Solo se recarga la pestaña en la que se pulsa;
 * las demás avisan y esperan, para no perder lo que haya a medio escribir.
 */
export function setupPwa(): void {
  // En la app Android las versiones nuevas llegan con el APK.
  if (Capacitor.isNativePlatform()) return

  let registration: ServiceWorkerRegistration | undefined
  /** Se ha pulsado "Actualizar" en esta pestaña. */
  let updating = false
  /** El service worker nuevo ya está activo, pero esta pestaña sigue con el código anterior. */
  let updated = false
  let reloaded = false

  const reload = () => {
    if (reloaded) return
    reloaded = true
    window.location.reload()
  }

  const dismiss = (message: string) => {
    for (const t of getToasts()) if (t.message === message) dismissToast(t.id)
  }

  const show = (message: string, label: string, onClick: () => void) => {
    // Si ya está a la vista no se repite (volvería a animarse).
    if (!getToasts().some((t) => t.message === message)) toast(message, { action: { label, onClick } })
  }

  const offerReload = () => show(UPDATED, 'Recargar', reload)

  const offerUpdate = () => show(NEW_VERSION, 'Actualizar', update)

  const onReplaced = () => {
    if (updating) return reload()
    updated = true
    dismiss(NEW_VERSION)
    offerReload()
  }

  // Cubre también las pestañas sin controlador (primera visita), que no reciben `controllerchange`.
  const watched = new WeakSet<ServiceWorker>()
  const watchWaiting = (worker: ServiceWorker | null | undefined) => {
    if (!worker || watched.has(worker)) return
    watched.add(worker)
    worker.addEventListener('statechange', () => {
      if (worker.state === 'activated') onReplaced()
    })
  }

  function update() {
    // Otra pestaña ya actualizó: basta con recargar.
    if (registration && !registration.waiting) return reload()
    updating = true
    toast('Actualizando…', { persistent: true })
    setTimeout(reload, RELOAD_TIMEOUT)
    void updateSW(true)
  }

  if ('serviceWorker' in navigator) {
    let hadController = Boolean(navigator.serviceWorker.controller)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (updating || hadController) onReplaced()
      hadController = true
    })
  }

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      offerUpdate()
      void navigator.serviceWorker.getRegistration().then((r) => {
        registration ??= r
        watchWaiting(r?.waiting)
      })
    },
    // Sin esto, el plugin recarga por su cuenta todas las pestañas. De eso se encarga `onReplaced`.
    onNeedReload() {},
    onRegisteredSW(_url, r) {
      if (!r) return
      registration = r
      // Sin conexión, update() falla: se reintenta en la próxima ocasión.
      const check = () => void r.update().catch(() => {})
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return
        check()
        // El aviso se pudo cerrar con ✕: se vuelve a ofrecer al volver a la app.
        if (updated) offerReload()
        else if (!updating && r.waiting) {
          watchWaiting(r.waiting)
          offerUpdate()
        }
      })
      setInterval(check, HOUR)
    },
  })
}
