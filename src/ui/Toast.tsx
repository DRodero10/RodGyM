import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { dismissToast, getToasts, subscribeToasts } from './toastStore'

/** Avisos abajo, por encima de la barra de navegación. */
export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts)
  const box = useRef<HTMLDivElement>(null)

  // Un aviso que no se cierra solo taparía el final de la pantalla: se deja sitio para poder desplazarlo.
  useLayoutEffect(() => {
    if (!toasts.some((t) => t.action || t.persistent)) return
    document.body.style.setProperty('--toast-h', `${box.current?.offsetHeight ?? 0}px`)
    document.body.setAttribute('data-toast-open', '')
    return () => {
      document.body.removeAttribute('data-toast-open')
      document.body.style.removeProperty('--toast-h')
    }
  }, [toasts])

  return (
    <div
      ref={box}
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-20 mx-auto flex w-full max-w-120 flex-col gap-2 px-4"
    >
      {/* Sin capa de Tailwind: gana al padding-bottom del contenido principal. */}
      <style>{'body[data-toast-open] main{padding-bottom:calc(7.5rem + var(--toast-h, 0px) + env(safe-area-inset-bottom))}'}</style>
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex animate-slide-up items-center gap-2 rounded-xl border border-line bg-card py-1 pr-1 pl-4 text-sm text-fg shadow-lg"
        >
          <span className="min-w-0 flex-1 py-2 [overflow-wrap:anywhere]">{t.message}</span>
          {t.action && (
            <button
              type="button"
              className="min-h-11 shrink-0 rounded-lg bg-accent px-3 font-semibold text-accent-fg"
              onClick={() => {
                dismissToast(t.id)
                t.action?.onClick()
              }}
            >
              {t.action.label}
            </button>
          )}
          <button type="button" aria-label="Cerrar aviso" className="h-11 w-11 shrink-0 text-muted" onClick={() => dismissToast(t.id)}>
            ✕
          </button>
        </div>
      ))}
    </div>
  )
}
