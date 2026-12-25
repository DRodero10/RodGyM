import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { MAX_NAME } from '../../data/routineFile'
import { db } from '../../data/db'
import type { Exercise, TemplateExercise } from '../../data/types'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { Loading } from '../../ui/Loading'
import { toast } from '../../ui/toastStore'
import { useAction } from '../../ui/useAction'
import { Button, NumberField, TextInput } from './controls'
import { ExercisePicker } from './ExercisePicker'
import {
  DUPLICATE_DAY,
  addTemplateExercise,
  groupByMuscle,
  isDayNameTaken,
  listTemplateExercises,
  moveTemplateExercise,
  removeTemplateExercise,
  updateDayTemplate,
  updateTemplateExercise,
} from './routineData'

type Row = TemplateExercise & { exercise?: Exercise; muscleGroup: string }

export function DayEditor({ id, onBack }: { id: string; onBack: () => void }) {
  const template = useLiveQuery(async () => (await db.dayTemplates.get(id)) ?? null, [id])
  const rows = useLiveQuery(async (): Promise<Row[]> => {
    const tes = await listTemplateExercises(db, id)
    const exs = await db.exercises.bulkGet(tes.map((t) => t.exerciseId))
    return tes.map((t, i) => ({ ...t, exercise: exs[i], muscleGroup: exs[i]?.muscleGroup ?? 'Otros' }))
  }, [id])
  const templates = useLiveQuery(() => db.dayTemplates.toArray(), [])
  const [picking, setPicking] = useState(false)
  const [nameError, setNameError] = useState<string | null>(null)
  const { busy, run } = useAction()
  const save = (action: () => unknown) => void runSafe(action, 'No se pudo guardar')
  const move = (teId: string, dir: -1 | 1) => run(() => moveTemplateExercise(db, teId, dir), 'No se pudo mover')

  // El día se ha borrado mientras se editaba: se vuelve a la lista.
  useEffect(() => {
    if (template !== null) return
    toast('Ese día ya no existe')
    onBack()
  }, [template, onBack])

  if (!template || !rows) return <Loading />

  return (
    <div className="flex flex-col gap-4">
      <Button className="self-start" onClick={onBack}>
        ‹ Volver
      </Button>
      <Card className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          Nombre del día
          <TextInput
            key={template.name}
            defaultValue={template.name}
            maxLength={MAX_NAME}
            aria-invalid={nameError !== null}
            onChange={(e) =>
              setNameError(isDayNameTaken(templates ?? [], e.target.value.trim(), id) ? DUPLICATE_DAY : null)
            }
            onBlur={(e) => {
              const v = e.currentTarget.value.trim()
              if (v && v !== template.name && !isDayNameTaken(templates ?? [], v, id)) {
                setNameError(null)
                save(() => updateDayTemplate(db, id, { name: v }))
              } else {
                if (v && v !== template.name) setNameError(`${DUPLICATE_DAY}: se mantiene el anterior.`)
                else setNameError(null)
                e.currentTarget.value = template.name
              }
            }}
          />
        </label>
        {nameError && (
          <p role="alert" className="text-sm text-danger">
            {nameError}
          </p>
        )}
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-6 accent-accent"
            checked={template.hasCardio}
            onChange={(e) => {
              const hasCardio = e.target.checked
              save(() => updateDayTemplate(db, id, { hasCardio }))
            }}
          />
          Lleva cardio (+ run)
        </label>
      </Card>

      {groupByMuscle(rows).map(([group, items]) => (
        <section key={group} className="flex flex-col gap-2">
          <h2 className="text-sm font-medium tracking-wide text-muted uppercase [overflow-wrap:anywhere]">{group}</h2>
          {items.map((r, j) => {
            return (
              <Card key={r.id} className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <div className="font-medium">{r.exercise?.name ?? r.exerciseId}</div>
                    {r.exercise?.variant && <div className="text-sm text-muted">{r.exercise.variant}</div>}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      aria-label="Subir"
                      disabled={j === 0}
                      className="w-11 px-0"
                      onClick={() => move(r.id, -1)}
                    >
                      ↑
                    </Button>
                    <Button
                      aria-label="Bajar"
                      disabled={j === items.length - 1}
                      className="w-11 px-0"
                      onClick={() => move(r.id, 1)}
                    >
                      ↓
                    </Button>
                  </div>
                </div>
                <div className="flex gap-2">
                  <NumberField label="Series" min={1} max={20} value={r.sets} onCommit={(n) => save(() => updateTemplateExercise(db, r.id, { sets: n }))} />
                  <NumberField
                    label={r.exercise?.unit === 'seconds' ? 'Seg mín' : 'Reps mín'}
                    min={1}
                    max={100}
                    value={r.repsMin}
                    onCommit={(n) => save(() => updateTemplateExercise(db, r.id, { repsMin: n, repsMax: Math.max(n, r.repsMax) }))}
                  />
                  <NumberField
                    label={r.exercise?.unit === 'seconds' ? 'Seg máx' : 'Reps máx'}
                    min={1}
                    max={100}
                    value={r.repsMax}
                    onCommit={(n) => save(() => updateTemplateExercise(db, r.id, { repsMax: n, repsMin: Math.min(n, r.repsMin) }))}
                  />
                </div>
                <div className="flex gap-2">
                  <NumberField label="RIR" max={10} value={r.rirTarget} onCommit={(n) => save(() => updateTemplateExercise(db, r.id, { rirTarget: n }))} />
                  <NumberField
                    label="Descanso (s)"
                    max={900}
                    value={r.restSeconds}
                    onCommit={(n) => save(() => updateTemplateExercise(db, r.id, { restSeconds: n }))}
                  />
                  <div className="flex flex-1 items-end">
                    <Button
                      kind="danger"
                      className="w-full"
                      disabled={busy}
                      onClick={() => run(() => removeTemplateExercise(db, r.id), 'No se pudo borrar')}
                    >
                      Quitar
                    </Button>
                  </div>
                </div>
                <label className="flex flex-col gap-1 text-xs text-muted">
                  Nota
                  <TextInput
                    key={r.note ?? ''}
                    defaultValue={r.note ?? ''}
                    placeholder="Opcional"
                    onBlur={(e) => {
                      const v = e.currentTarget.value.trim()
                      if (v !== (r.note ?? '')) save(() => updateTemplateExercise(db, r.id, { note: v || undefined }))
                    }}
                  />
                </label>
              </Card>
            )
          })}
        </section>
      ))}
      {rows.length === 0 && <p className="text-sm text-muted">Aún no hay ejercicios en este día.</p>}

      {picking ? (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={(exerciseId) =>
            run(async () => {
              await addTemplateExercise(db, id, exerciseId)
              setPicking(false)
            }, 'No se pudo añadir')
          }
        />
      ) : (
        <Button kind="primary" onClick={() => setPicking(true)}>
          + Añadir ejercicio
        </Button>
      )}
    </div>
  )
}
