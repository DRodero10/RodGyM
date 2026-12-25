import { useSyncExternalStore } from 'react'
import { dismissToast, getToasts, subscribeToasts } from './toastStore'

/** Avisos abajo, por encima de la barra de navegación. */
export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts)
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-20 mx-auto flex w-full max-w-120 flex-col gap-2 px-4"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex animate-slide-up items-center gap-2 rounded-xl border border-line bg-card py-1 pr-1 pl-4 text-sm text-fg shadow-lg"
        >
          <span className="min-w-0 flex-1 py-2">{t.message}</span>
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
