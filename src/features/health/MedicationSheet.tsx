import { useState } from 'react'
import { db } from '../../data/db'
import type { DentalAction, Medication, MedicationKind, PillColor, PillShape, Weekday } from '../../data/types'
import { todayStr } from '../../lib/dates'
import { dentalAction } from '../../lib/reminders'
import { runSafe } from '../../lib/runSafe'
import { checkPermission, requestPermission } from '../../notifications'
import { toast } from '../../ui/toastStore'
import { useAction } from '../../ui/useAction'
import { Button, TextInput } from '../routine/controls'
import { AlignerFields } from './AlignerFields'
import { alignerDraft, alignerFromDraft, DENTAL_TEMPLATES } from './dental'
import { checkAligner, deleteMedication, saveMedication } from './healthRepo'
import { PillIcon } from './PillIcon'
import { DENTAL_SHAPES, PILL_COLORS, PILL_SHAPES } from './pillColors'
import { DENIED_HELP, ReminderNotes } from './ReminderNotes'
import { syncReminders } from './reminderSync'
import { Sheet } from './Sheet'

const DAYS: [Weekday, string, string][] = [
  [1, 'L', 'Lunes'],
  [2, 'M', 'Martes'],
  [3, 'X', 'Miércoles'],
  [4, 'J', 'Jueves'],
  [5, 'V', 'Viernes'],
  [6, 'S', 'Sábado'],
  [7, 'D', 'Domingo'],
]

type Draft = Omit<Medication, 'id'> & { id?: string }

const emptyDraft: Draft = {
  name: '',
  dose: '1 comprimido',
  shape: 'round',
  color: 'blue',
  times: ['08:00'],
  days: [1, 2, 3, 4, 5, 6, 7],
  active: true,
  notes: '',
}

const emptyDental: Draft = { ...emptyDraft, kind: 'dental', dose: '', shape: 'aligner', times: ['23:00'] }

const KINDS: [MedicationKind, string][] = [
  ['med', 'Medicación'],
  ['dental', 'Aparato dental'],
]

const picker = (selected: boolean) =>
  `flex min-h-11 flex-col items-center justify-center rounded-xl border ${selected ? 'border-accent ring-2 ring-accent' : 'border-line'}`

export function MedicationSheet({ medication, onClose }: { medication?: Medication; onClose: () => void }) {
  const [draft, setDraft] = useState<Draft>(medication ?? emptyDraft)
  // Aparato dental: acciones en paralelo a `times` (así no se pierden al cambiar una hora).
  const [actions, setActions] = useState<DentalAction[]>(() => (medication ? medication.times.map((t) => dentalAction(medication, t)) : ['put']))
  const [aligner, setAligner] = useState(() => alignerDraft(medication?.alignerChange, todayStr()))
  const dental = draft.kind === 'dental'
  const shapes: Partial<Record<PillShape, string>> = dental ? DENTAL_SHAPES : PILL_SHAPES
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const { busy, run } = useAction()
  const set = (patch: Partial<Draft>) => {
    setError('')
    setDraft((d) => ({ ...d, ...patch }))
  }

  const changeKind = (kind: MedicationKind) => {
    if ((draft.kind ?? 'med') === kind) return
    set({ ...(kind === 'dental' ? emptyDental : { ...emptyDraft, kind: undefined }), name: draft.name, notes: draft.notes })
    setActions(['put'])
  }

  const submit = () => {
    if (!draft.name.trim()) return setError('Escribe el nombre')
    if (!draft.times.some(Boolean)) return setError('Añade al menos una hora')
    if (draft.days.length === 0) return setError('Elige al menos un día')
    const filled = draft.times.filter(Boolean)
    if (dental && new Set(filled).size !== filled.length) return setError('Hay dos horas iguales')
    const alignerChange = dental ? alignerFromDraft(aligner) : undefined
    try {
      if (alignerChange) checkAligner(alignerChange)
    } catch (e) {
      return setError((e as Error).message)
    }
    void run(async () => {
      await saveMedication(db, {
        ...draft,
        timeActions: dental ? Object.fromEntries(draft.times.map((t, i) => [t, actions[i] ?? 'put'])) : undefined,
        alignerChange,
      })
      onClose()
      // El permiso se pide después de guardar: la medicación queda apuntada aunque se deniegue.
      if (draft.active && (await checkPermission()) !== 'granted') {
        if ((await requestPermission()) === 'granted') await syncReminders()
        else toast(DENIED_HELP, { persistent: true })
      }
    }, 'No se pudo guardar')
  }

  return (
    <Sheet
      title={medication ? (dental ? 'Editar aparato' : 'Editar medicación') : dental ? 'Nuevo aparato' : 'Nueva medicación'}
      onClose={onClose}
    >
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {!medication && (
          <div role="group" aria-label="Tipo" className="grid grid-cols-2 gap-1.5">
            {KINDS.map(([kind, label]) => {
              const on = (draft.kind ?? 'med') === kind
              return (
                <button key={kind} type="button" aria-pressed={on} className={`${picker(on)} text-sm font-semibold`} onClick={() => changeKind(kind)}>
                  {label}
                </button>
              )
            })}
          </div>
        )}
        {!medication && dental && (
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1 text-xs text-muted">Plantillas</legend>
            {DENTAL_TEMPLATES.map(({ label, actions: templateActions, ...template }) => (
              <Button
                key={label}
                onClick={() => {
                  set(template)
                  setActions(templateActions)
                }}
              >
                {label}
              </Button>
            ))}
          </fieldset>
        )}
        <div className="flex items-center gap-3 rounded-xl border border-line bg-bg p-3">
          <PillIcon shape={draft.shape} color={draft.color} className="size-14" />
          <div className="min-w-0">
            <p className="font-semibold [overflow-wrap:anywhere]">{draft.name.trim() || 'Sin nombre'}</p>
            <p className="text-sm text-muted [overflow-wrap:anywhere]">{dental ? 'Aparato dental' : draft.dose}</p>
          </div>
        </div>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Nombre
          <TextInput value={draft.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} />
        </label>
        {!dental && (
          <label className="flex flex-col gap-1 text-xs text-muted">
            Dosis
            <TextInput value={draft.dose} maxLength={60} placeholder="1 comprimido" onChange={(e) => set({ dose: e.target.value })} />
          </label>
        )}

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-xs text-muted">Forma</legend>
          <div className={`grid gap-1.5 ${dental ? 'grid-cols-2' : 'grid-cols-5'}`}>
            {(Object.keys(shapes) as PillShape[]).map((shape) => (
              <button key={shape} type="button" aria-pressed={draft.shape === shape} className={`${picker(draft.shape === shape)} py-1`} onClick={() => set({ shape })}>
                <PillIcon shape={shape} color={draft.color} className="size-9" />
                <span className="text-[10px]">{shapes[shape]}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-xs text-muted">Color</legend>
          <div className="flex flex-wrap justify-between gap-y-1.5">
            {(Object.keys(PILL_COLORS) as PillColor[]).map((color) => (
              <button
                key={color}
                type="button"
                aria-label={PILL_COLORS[color].label}
                aria-pressed={draft.color === color}
                className={`${picker(draft.color === color)} size-11 rounded-full!`}
                onClick={() => set({ color })}
              >
                <svg viewBox="0 0 24 24" className="size-7" aria-hidden>
                  <circle cx="12" cy="12" r="11" fill={PILL_COLORS[color].main} stroke={PILL_COLORS[color].dark} />
                </svg>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-xs text-muted">Horas</legend>
          {draft.times.map((time, i) => (
            <div key={i} className="flex gap-2">
              <TextInput
                type="time"
                className="min-w-0 flex-1"
                aria-label={`Hora ${i + 1}`}
                value={time}
                onChange={(e) => set({ times: draft.times.map((t, j) => (j === i ? e.target.value : t)) })}
              />
              {dental && (
                <div role="group" aria-label={`Qué hacer a la hora ${i + 1}`} className="flex shrink-0 gap-1">
                  {(['put', 'remove'] as const).map((action) => {
                    const on = (actions[i] ?? 'put') === action
                    return (
                      <button
                        key={action}
                        type="button"
                        aria-pressed={on}
                        className={`min-h-11 rounded-xl border px-2.5 text-sm font-semibold ${on ? 'border-accent bg-accent text-accent-fg' : 'border-line text-muted'}`}
                        onClick={() => setActions(draft.times.map((_, j) => (j === i ? action : (actions[j] ?? 'put'))))}
                      >
                        {action === 'put' ? 'Poner' : 'Quitar'}
                      </button>
                    )
                  })}
                </div>
              )}
              <Button
                className="min-w-11"
                aria-label={`Quitar la hora ${time || i + 1}`}
                disabled={draft.times.length === 1}
                onClick={() => {
                  set({ times: draft.times.filter((_, j) => j !== i) })
                  setActions(actions.filter((_, j) => j !== i))
                }}
              >
                ✕
              </Button>
            </div>
          ))}
          <Button
            onClick={() => {
              set({ times: [...draft.times, '21:00'] })
              setActions([...draft.times.map((_, j) => actions[j] ?? 'put'), 'put'])
            }}
          >
            + Añadir hora
          </Button>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-xs text-muted">Días</legend>
          <div className="grid grid-cols-7 gap-0.5">
            {DAYS.map(([day, short, long]) => {
              const on = draft.days.includes(day)
              return (
                <button
                  key={day}
                  type="button"
                  aria-label={long}
                  aria-pressed={on}
                  className={`min-h-11 rounded-xl border text-sm font-semibold ${on ? 'border-accent bg-accent text-accent-fg' : 'border-line text-muted'}`}
                  onClick={() => set({ days: on ? draft.days.filter((d) => d !== day) : [...draft.days, day] })}
                >
                  {short}
                </button>
              )
            })}
          </div>
        </fieldset>

        {dental && (
          <AlignerFields
            value={aligner}
            onChange={(value) => {
              setError('')
              setAligner(value)
            }}
          />
        )}
        <label className="flex flex-col gap-1 text-xs text-muted">
          Notas
          <textarea
            className="min-h-20 rounded-xl border border-line bg-bg px-3 py-2 text-base text-fg placeholder:text-muted"
            value={draft.notes ?? ''}
            maxLength={500}
            placeholder={dental ? 'Limpiarlo antes, guardarlo en la caja…' : 'Con comida, en ayunas…'}
            onChange={(e) => set({ notes: e.target.value })}
          />
        </label>
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
          {dental ? 'Activo (sale en tu día y avisa)' : 'Activa (sale en tus tomas y avisa)'}
          <input type="checkbox" className="size-6" checked={draft.active} onChange={(e) => set({ active: e.target.checked })} />
        </label>
        <ReminderNotes />
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" kind="primary" disabled={busy}>
          Guardar
        </Button>
        {medication &&
          (confirming ? (
            <div role="alertdialog" aria-label="Confirmar borrado" className="flex flex-col gap-2 rounded-xl border border-danger p-3">
              <p className="text-sm">
                ¿Borrar “{medication.name}” y su registro{dental ? '' : ' de tomas'}?
              </p>
              <div className="flex gap-2">
                <Button autoFocus className="flex-1" onClick={() => setConfirming(false)}>
                  Cancelar
                </Button>
                <Button
                  kind="dangerSolid"
                  className="flex-1"
                  disabled={busy}
                  onClick={() =>
                    void runSafe(async () => {
                      await deleteMedication(db, medication.id)
                      onClose()
                    }, 'No se pudo borrar')
                  }
                >
                  Sí, borrar
                </Button>
              </div>
            </div>
          ) : (
            <Button kind="danger" onClick={() => setConfirming(true)}>
              {dental ? 'Borrar aparato' : 'Borrar medicación'}
            </Button>
          ))}
      </form>
    </Sheet>
  )
}
