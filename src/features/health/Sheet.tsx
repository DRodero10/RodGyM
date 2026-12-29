import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Hoja inferior modal sobre <dialog>: foco atrapado y Escape de serie. Montarla = abrirla. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // Un toque en el fondo oscuro llega al propio <dialog>.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-120 animate-slide-up overflow-y-auto overscroll-contain rounded-t-2xl border border-line bg-card p-0 text-fg backdrop:bg-black/60"
    >
      <div className="flex flex-col gap-4 px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-2">
          <h2 id={titleId} className="text-lg font-bold">
            {title}
          </h2>
          <button type="button" aria-label="Cerrar" className="h-11 w-11 shrink-0 rounded-xl text-muted" onClick={onClose}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  )
}
