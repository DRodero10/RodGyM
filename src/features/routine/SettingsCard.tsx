import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { defaultRepsOf, MAX_REPS, MIN_REPS, updateDefaultReps } from '../../data/profile'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { Button, NumberField } from './controls'

/** Ajustes de la app (pestaña Rutina). Se guardan al cambiar. */
export function SettingsCard() {
  const reps = useLiveQuery(async () => defaultRepsOf(await db.profile.get('me')), [])
  if (reps === undefined) return null
  const save = (change: (current: number) => number) =>
    void runSafe(() => updateDefaultReps(db, change), 'No se pudo guardar')
  return (
    <Card className="flex flex-col gap-2">
      <h2 className="font-medium">Ajustes</h2>
      <div className="flex items-start gap-2">
        {/* mt-5: a la altura del campo, bajo su etiqueta. */}
        <Button className="mt-5 min-w-11 text-xl" aria-label="Bajar las repeticiones por defecto" disabled={reps <= MIN_REPS} onClick={() => save((n) => n - 1)}>
          −
        </Button>
        <NumberField label="Repeticiones por defecto" value={reps} min={MIN_REPS} max={MAX_REPS} onCommit={(n) => save(() => n)} />
        <Button className="mt-5 min-w-11 text-xl" aria-label="Subir las repeticiones por defecto" disabled={reps >= MAX_REPS} onClick={() => save((n) => n + 1)}>
          +
        </Button>
      </div>
      <p className="text-xs text-muted">Cada serie nueva se rellena con este número de repeticiones</p>
    </Card>
  )
}
