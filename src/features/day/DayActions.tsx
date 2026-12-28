import { useState } from 'react'
import { db } from '../../data/db'
import type { DayTemplate } from '../../data/types'
import { formatLong, todayStr } from '../../lib/dates'
import type { PostponePlan } from '../../lib/postpone'
import { runSafe } from '../../lib/runSafe'
import { toast } from '../../ui/toastStore'
import { useAction } from '../../ui/useAction'
import { postponeDay, removeDayException, setDayException, undoPostpone } from './sessionRepo'

interface Props {
  date: string
  templates: DayTemplate[]
  /** Lo que se está viendo (null = descanso). */
  current: string | null
  /** Lo que tocaría sin el cambio de este día. */
  base: string | null
  weekly: boolean
  /** El día tiene un cambio de entreno: se ofrece "Volver al plan". */
  overridden: boolean
  /** Qué hay ya registrado este día, para avisar; null = nada. */
  recorded: string | null
  /** null = no se puede aplazar. */
  postpone: PostponePlan | null
}

const btn = 'min-h-11 rounded-xl border px-4 text-sm font-semibold'
const option = 'min-h-11 w-full min-w-0 rounded-xl border px-3 py-2 text-left text-sm font-medium [overflow-wrap:anywhere] disabled:opacity-40'

/** "Cambiar entreno", "Volver al plan" y "Aplazar al próximo día". */
export function DayActions({ date, templates, current, base, weekly, overridden, recorded, postpone }: Props) {
  const [panel, setPanel] = useState<'change' | 'reset' | null>(null)
  const { busy, run } = useAction()
  const nameOf = (id: string) => templates.find((t) => t.id === id)?.name ?? 'el entreno'

  const pick = (id: string | null) =>
    run(async () => {
      if (id !== current) {
        // En modo semanal, elegir lo que ya tocaba es volver al plan.
        if (weekly && id === base) await removeDayException(date)
        else await setDayException(date, id)
      }
      setPanel(null)
    }, 'No se pudo cambiar el día')

  const reset = () =>
    run(async () => {
      await removeDayException(date)
      setPanel(null)
    }, 'No se pudo cambiar el día')

  const putOff = () =>
    run(async () => {
      const done = await postponeDay(date, todayStr())
      if (!done) return
      const { plan, undo } = done
      const lost = plan.lost ? ` No quedaba descanso esta semana: se pierde ${nameOf(plan.lost)}.` : ''
      toast(`Entreno aplazado al ${formatLong(plan.target).toLowerCase()}.${lost}`, {
        action: {
          label: 'Deshacer',
          onClick: () => void runSafe(() => undoPostpone(undo, db), 'No se pudo deshacer'),
        },
      })
    }, 'No se pudo aplazar')

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-expanded={panel === 'change'}
          onClick={() => setPanel(panel === 'change' ? null : 'change')}
          className={`${btn} border-accent text-accent`}
        >
          Cambiar entreno
        </button>
        {overridden && (
          <button
            type="button"
            disabled={busy}
            onClick={() => (recorded ? setPanel('reset') : void reset())}
            className={`${btn} border-line text-muted`}
          >
            Volver al plan
          </button>
        )}
        {postpone && (
          <button type="button" disabled={busy} onClick={() => void putOff()} className={`${btn} border-line`}>
            Aplazar al próximo día
          </button>
        )}
      </div>

      {panel === 'change' && (
        <div role="group" aria-label="Elegir entreno" className="animate-fade-in space-y-2 rounded-xl border border-line p-3">
          {recorded ? (
            <p className="text-sm">{recorded}; se conservan en el historial.</p>
          ) : (
            <p className="text-sm text-muted">Solo cambia este día.</p>
          )}
          {[...templates, null].map((t) => {
            const id = t?.id ?? null
            return (
              <button
                key={id ?? 'rest'}
                type="button"
                disabled={busy}
                aria-pressed={id === current}
                onClick={() => void pick(id)}
                className={`${option} ${id === current ? 'border-accent text-accent' : 'border-line'}`}
              >
                {t?.name ?? 'Descanso'}
              </button>
            )
          })}
          <button type="button" onClick={() => setPanel(null)} className={`${btn} w-full border-transparent text-muted`}>
            Cancelar
          </button>
        </div>
      )}

      {panel === 'reset' && (
        <div role="alertdialog" aria-label="Volver al plan" className="animate-fade-in rounded-xl border border-line p-3">
          <p className="text-sm">Lo registrado este día se conserva en tu historial. ¿Volver al plan?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => setPanel(null)} className={`${btn} border-line`}>Cancelar</button>
            <button type="button" disabled={busy} onClick={() => void reset()} className={`${btn} border-accent bg-accent text-accent-fg`}>Sí, volver al plan</button>
          </div>
        </div>
      )}
    </div>
  )
}
