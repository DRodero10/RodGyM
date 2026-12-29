import { useState } from 'react'
import { updater, type CheckResult } from '../../updates'
import { UpdateBanner, useUpdateState } from '../../ui/UpdateBanner'
import { useAction } from '../../ui/useAction'
import { Button } from './controls'

/** Versión instalada del APK y comprobación a mano. En la web no aparece. */
export function VersionInfo() {
  const { installed } = useUpdateState()
  const { busy, run } = useAction()
  const [result, setResult] = useState<CheckResult | null>(null)
  if (!installed) return null
  return (
    <div className="flex flex-col gap-2">
      <p className="text-center text-sm text-muted">
        Versión {installed.versionName} ({installed.versionCode})
      </p>
      <Button
        disabled={busy}
        onClick={() =>
          void run(async () => {
            setResult(null)
            setResult(await updater.check(true))
          }, 'No se pudo comprobar')
        }
      >
        {busy ? 'Buscando…' : 'Buscar actualizaciones'}
      </Button>
      {result === 'latest' && (
        <p role="status" className="text-center text-sm text-muted">
          Ya tienes la última versión
        </p>
      )}
      {result === 'failed' && (
        <>
          <p role="status" className="text-center text-sm text-muted">
            No se ha podido comprobar. {updater.failureMessage()}
          </p>
          <Button onClick={updater.download}>Descargar la última versión</Button>
        </>
      )}
      {result === 'update' && <UpdateBanner />}
    </div>
  )
}
