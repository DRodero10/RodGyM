import { useState } from 'react'
import { db } from '../../data/db'
import { Card } from '../../ui/Card'
import { Button } from './controls'
import { clearRoutine } from './routineData'

interface Props {
  onExport: () => Promise<void>
  onCancel: () => void
  onCleared: () => void
}

export function ClearRoutine({ onExport, onCancel, onCleared }: Props) {
  const [history, setHistory] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <Card className="flex flex-col gap-3 border-danger!" role="alertdialog" aria-labelledby="clear-title">
      <h2 id="clear-title" className="font-medium text-danger">
        ¿Borrar la rutina actual?
      </h2>
      <p className="text-sm">
        Se borrarán tus días, ejercicios de cada día, la semana y los bloques de intensidad.{' '}
        {history ? 'También se borrará tu historial de entrenos y pesos.' : 'Tu historial de entrenos y pesos se conserva.'}
      </p>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="size-6 accent-danger"
          checked={history}
          onChange={(e) => setHistory(e.target.checked)}
        />
        Borrar también mi historial de entrenos
      </label>
      {error && <p className="text-sm text-danger">{error}</p>}
      <Button disabled={busy} onClick={() => void onExport()}>
        Exportar antes de borrar
      </Button>
      <div className="flex gap-2">
        <Button className="flex-1" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          kind="dangerSolid"
          className="flex-1"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await clearRoutine(db, { history })
              onCleared()
            } catch (e) {
              setError(`No se pudo borrar: ${(e as Error).message}`)
              setBusy(false)
            }
          }}
        >
          Sí, borrar
        </Button>
      </div>
    </Card>
  )
}
