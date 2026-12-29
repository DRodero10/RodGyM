import { useLiveQuery } from 'dexie-react-hooks'
import { useSyncExternalStore } from 'react'
import { db } from '../../data/db'
import { defaultRepsOf, MAX_REPS, MIN_REPS, updateDefaultReps } from '../../data/profile'
import { runSafe } from '../../lib/runSafe'
import { setThemePref, subscribeTheme, themePref, type ThemePref } from '../../theme'
import { Card } from '../../ui/Card'
import { Button, NumberField } from './controls'

const THEMES: [ThemePref, string][] = [
  ['light', 'Claro'],
  ['dark', 'Oscuro'],
  ['system', 'Según el móvil'],
]

function ThemePicker() {
  const pref = useSyncExternalStore(subscribeTheme, themePref)
  return (
    <div role="group" aria-labelledby="tema" className="mb-2">
      <p id="tema" className="mb-1.5 text-sm">
        Tema
      </p>
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-line p-1">
        {THEMES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={pref === value}
            onClick={() => setThemePref(value)}
            className={`min-h-11 rounded-lg px-1 text-sm leading-tight font-medium ${pref === value ? 'bg-accent text-accent-fg' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Ajustes de la app (pestaña Rutina). Se guardan al cambiar. */
export function SettingsCard() {
  const reps = useLiveQuery(async () => defaultRepsOf(await db.profile.get('me')), [])
  if (reps === undefined) return null
  const save = (change: (current: number) => number) =>
    void runSafe(() => updateDefaultReps(db, change), 'No se pudo guardar')
  return (
    <Card className="flex flex-col gap-2">
      <h2 className="font-medium">Ajustes</h2>
      <ThemePicker />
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
