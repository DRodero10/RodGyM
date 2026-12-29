import { useSyncExternalStore } from 'react'
import { updater } from '../updates'
import { Card } from './Card'

export const useUpdateState = () => useSyncExternalStore(updater.subscribe, updater.getState)

/** Aviso de APK nuevo. No pinta nada en la web ni si no hay versión nueva. */
export function UpdateBanner({ className = '' }: { className?: string }) {
  const { update } = useUpdateState()
  if (!update) return null
  return (
    <Card role="status" className={`animate-slide-up border-accent! ${className}`}>
      <p className="font-semibold">
        Hay una versión nueva de RodSalud{' '}
        <span className="whitespace-nowrap">
          ({update.versionName} · {update.versionCode})
        </span>
      </p>
      {update.summary && <p className="mt-1 line-clamp-3 text-sm text-muted [overflow-wrap:anywhere]">{update.summary}</p>}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className="min-h-11 flex-1 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg"
          onClick={updater.download}
        >
          Descargar
        </button>
        <button
          type="button"
          className="min-h-11 flex-1 rounded-xl border border-line px-4 text-sm font-medium"
          onClick={updater.dismiss}
        >
          Más tarde
        </button>
      </div>
    </Card>
  )
}
