import { useState } from 'react'
import { db } from '../../data/db'
import { Card } from '../../ui/Card'
import { useAction } from '../../ui/useAction'
import { downloadBackup } from './Backup'
import { Button } from './controls'
import { clearRoutine } from './routineData'

interface Props {
  onCancel: () => void
  onCleared: () => void
}

export function ClearRoutine({ onCancel, onCleared }: Props) {
  const [history, setHistory] = useState(false)
  const { busy, run } = useAction()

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
      <Button
        disabled={busy}
        onClick={() =>
          void run(async () => {
            await downloadBackup()
            await new Promise((r) => setTimeout(r, 800))
          }, 'No se pudo guardar la copia')
        }
      >
        Guardar copia completa antes de borrar
      </Button>
      <div className="flex gap-2">
        <Button className="flex-1" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          kind="dangerSolid"
          className="flex-1"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await clearRoutine(db, { history })
              onCleared()
            }, 'No se pudo borrar')
          }
        >
          Sí, borrar
        </Button>
      </div>
    </Card>
  )
}
