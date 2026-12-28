import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import type { PlanMode } from '../../data/types'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { listDayTemplates, setPlanMode } from './routineData'

const MODES: { value: PlanMode; label: string; help: string }[] = [
  {
    value: 'weekly',
    label: 'Por días de la semana',
    help: 'Cada día de la semana tiene su entreno. Si un día no vas, puedes aplazarlo al siguiente.',
  },
  {
    value: 'sequence',
    label: 'En orden',
    help: 'Los entrenos van seguidos. Si un día no vas, ese entreno pasa al próximo día de gimnasio y no te saltas ninguno.',
  },
]

/** Elección del modo de planificación (pestaña Semana). */
export function PlanModeCard() {
  const mode = useLiveQuery(async () => (await db.profile.get('me'))?.planMode ?? 'weekly', [])
  const templates = useLiveQuery(() => listDayTemplates(db), [])
  if (!mode || !templates) return null
  return (
    <Card className="flex flex-col gap-2" role="radiogroup" aria-label="Modo de planificación">
      <h2 className="font-medium">Modo de planificación</h2>
      {MODES.map((m) => (
        <label
          key={m.value}
          className={`flex min-h-11 cursor-pointer gap-3 rounded-xl border p-3 ${mode === m.value ? 'border-accent' : 'border-line'}`}
        >
          <input
            type="radio"
            name="plan-mode"
            className="mt-0.5 size-5 shrink-0 accent-accent"
            checked={mode === m.value}
            onChange={() => void runSafe(() => setPlanMode(db, m.value), 'No se pudo guardar')}
          />
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{m.label}</span>
            <span className="block text-xs text-muted">{m.help}</span>
          </span>
        </label>
      ))}
      {mode === 'sequence' && (
        <div className="animate-fade-in space-y-1 text-sm [overflow-wrap:anywhere]">
          <p>
            <span className="font-medium">Orden:</span> {templates.map((t) => t.name).join(' → ')}
          </p>
          <p className="text-muted">
            Se cambia reordenando los tipos de día en la pestaña Días. Abajo solo cuenta qué días vas al gimnasio y cuáles
            descansas.
          </p>
        </div>
      )}
    </Card>
  )
}
