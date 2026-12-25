import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../../data/db'
import type { Exercise, TemplateExercise } from '../../data/types'
import { Card } from '../../ui/Card'
import { Button, NumberField, TextInput } from './controls'
import { ExercisePicker } from './ExercisePicker'
import {
  addTemplateExercise,
  groupByMuscle,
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
  const [picking, setPicking] = useState(false)

  if (template === null)
    return (
      <div className="flex flex-col gap-4">
        <Button className="self-start" onClick={onBack}>
          ‹ Volver
        </Button>
        <p className="text-sm text-muted">Día eliminado.</p>
      </div>
    )
  if (!template || !rows) return null
  const position = new Map(rows.map((r, i) => [r.id, i]))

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
            onBlur={(e) => {
              const v = e.currentTarget.value.trim()
              if (v && v !== template.name) void updateDayTemplate(db, id, { name: v })
            }}
          />
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-6 accent-accent"
            checked={template.hasCardio}
            onChange={(e) => void updateDayTemplate(db, id, { hasCardio: e.target.checked })}
          />
          Lleva cardio (+ run)
        </label>
      </Card>

      {groupByMuscle(rows).map(([group, items]) => (
        <section key={group} className="flex flex-col gap-2">
          <h2 className="text-sm font-medium tracking-wide text-muted uppercase">{group}</h2>
          {items.map((r) => {
            const i = position.get(r.id)!
            return (
              <Card key={r.id} className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium">{r.exercise?.name ?? r.exerciseId}</div>
                    {r.exercise?.variant && <div className="text-sm text-muted">{r.exercise.variant}</div>}
                  </div>
                  <div className="flex gap-1">
                    <Button
                      aria-label="Subir"
                      disabled={i === 0}
                      className="w-11 px-0"
                      onClick={() => moveTemplateExercise(db, r.id, -1)}
                    >
                      ↑
                    </Button>
                    <Button
                      aria-label="Bajar"
                      disabled={i === rows.length - 1}
                      className="w-11 px-0"
                      onClick={() => moveTemplateExercise(db, r.id, 1)}
                    >
                      ↓
                    </Button>
                  </div>
                </div>
                <div className="flex gap-2">
                  <NumberField label="Series" min={1} value={r.sets} onCommit={(n) => updateTemplateExercise(db, r.id, { sets: n })} />
                  <NumberField
                    label={r.exercise?.unit === 'seconds' ? 'Seg mín' : 'Reps mín'}
                    min={1}
                    value={r.repsMin}
                    onCommit={(n) => updateTemplateExercise(db, r.id, { repsMin: n, repsMax: Math.max(n, r.repsMax) })}
                  />
                  <NumberField
                    label={r.exercise?.unit === 'seconds' ? 'Seg máx' : 'Reps máx'}
                    min={1}
                    value={r.repsMax}
                    onCommit={(n) => updateTemplateExercise(db, r.id, { repsMax: n, repsMin: Math.min(n, r.repsMin) })}
                  />
                </div>
                <div className="flex gap-2">
                  <NumberField label="RIR" value={r.rirTarget} onCommit={(n) => updateTemplateExercise(db, r.id, { rirTarget: n })} />
                  <NumberField
                    label="Descanso (s)"
                    value={r.restSeconds}
                    onCommit={(n) => updateTemplateExercise(db, r.id, { restSeconds: n })}
                  />
                  <div className="flex flex-1 items-end">
                    <Button kind="danger" className="w-full" onClick={() => removeTemplateExercise(db, r.id)}>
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
                      if (v !== (r.note ?? '')) void updateTemplateExercise(db, r.id, { note: v || undefined })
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
          onPick={async (exerciseId) => {
            await addTemplateExercise(db, id, exerciseId)
            setPicking(false)
          }}
        />
      ) : (
        <Button kind="primary" onClick={() => setPicking(true)}>
          + Añadir ejercicio
        </Button>
      )}
    </div>
  )
}
