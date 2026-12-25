import { useState } from 'react'
import type { Exercise, SetLog, TemplateExercise, DateStr } from '../../data/types'
import { epley1RM } from '../../lib/calc'
import { runSafe } from '../../lib/runSafe'
import { ProgressBar } from '../../ui/ProgressBar'
import { useAction } from '../../ui/useAction'
import { fmtNum, parseNum, repsLabel, targetText } from './dayLogic'
import { deleteSet, saveSet, type ExerciseHistory } from './sessionRepo'

interface Props {
  te: TemplateExercise
  exercise: Exercise
  date: DateStr
  dayTemplateId: string
  logs: SetLog[]
  history: ExerciseHistory | undefined
}

const inputCls =
  'w-full rounded-xl border border-line bg-bg px-1 py-3 text-center text-xl font-semibold text-fg outline-none focus:border-accent'

function SetRow({
  n, log, prefill, onSave, onDelete, canDelete, repsHint, seconds,
}: {
  seconds: boolean
  n: number
  log: SetLog | undefined
  prefill: { weightKg: number; reps: number } | undefined
  repsHint: string
  onSave: (w: number, r: number) => void
  onDelete: () => void
  canDelete: boolean
}) {
  const weightText = () => fmtNum(log?.weightKg ?? prefill?.weightKg ?? 0).replace(/^0$/, '')
  const repsText = () => String(log?.reps ?? prefill?.reps ?? '')
  const [w, setW] = useState(weightText)
  const [r, setR] = useState(repsText)
  // Si la serie guardada aparece o desaparece (p. ej. al borrarla), los campos se ponen al día.
  const [logId, setLogId] = useState(log?.id)
  if (log?.id !== logId) {
    setLogId(log?.id)
    setW(weightText())
    setR(repsText())
  }
  const wn = parseNum(w)
  const rn = parseNum(r)
  const step = (d: number) => setW(fmtNum(Math.max(0, (wn ?? 0) + d)))
  const saved = !!log && log.weightKg === (wn ?? 0) && log.reps === rn
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-4 text-center text-xs text-muted">{n}</span>
      <button type="button" aria-label="Restar 2,5 kg" onClick={() => step(-2.5)} className="h-12 w-8 shrink-0 rounded-lg border border-line text-lg text-muted">−</button>
      <div className="min-w-0 flex-1 basis-0">
        <input aria-label={`Peso serie ${n} (kg)`} inputMode="decimal" placeholder="kg" value={w} onChange={(e) => setW(e.target.value)} className={inputCls} />
      </div>
      <button type="button" aria-label="Sumar 2,5 kg" onClick={() => step(2.5)} className="h-12 w-8 shrink-0 rounded-lg border border-line text-lg text-muted">+</button>
      <div className="w-14 shrink-0">
        <input aria-label={`${seconds ? 'Segundos' : 'Repeticiones'} serie ${n}`} inputMode="numeric" placeholder={repsHint} value={r} onChange={(e) => setR(e.target.value)} className={inputCls} />
      </div>
      <button
        type="button"
        aria-label={`Guardar serie ${n}`}
        disabled={rn === undefined || (wn === undefined && !seconds)}
        onClick={() => rn !== undefined && (wn !== undefined || seconds) && onSave(wn ?? 0, rn)}
        className={`h-12 w-11 shrink-0 rounded-xl border text-xl font-bold disabled:opacity-30 ${saved ? 'border-accent bg-accent text-accent-fg' : 'border-accent text-accent'}`}
      >
        ✓
      </button>
      <button type="button" aria-label={`Borrar serie ${n}`} disabled={!canDelete} onClick={onDelete} className="h-12 w-7 shrink-0 text-muted disabled:opacity-30">✕</button>
    </div>
  )
}

export function ExerciseCard({ te, exercise, date, dayTemplateId, logs, history }: Props) {
  const [open, setOpen] = useState(false)
  const [extra, setExtra] = useState(0)
  const done = new Set(logs.map((l) => l.setNumber)).size
  const maxLogged = logs.reduce((m, l) => Math.max(m, l.setNumber), 0)
  const rows = Math.max(te.sets + extra, maxLogged)
  const lastWeight = history?.lastSets.length ? Math.max(...history.lastSets.map((s) => s.weightKg)) : null
  const marks = history?.marks
  const unit = exercise.unit ?? 'reps'
  const { busy, run } = useAction()

  const save = (setNumber: number, weightKg: number, reps: number) =>
    runSafe(() => saveSet({ date, dayTemplateId, exerciseId: exercise.id, setNumber, weightKg, reps }), 'No se pudo guardar')

  return (
    <div className="py-3">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-start justify-between gap-3 text-left">
        <span className="min-w-0">
          <span className="font-bold">{exercise.name}</span>
          {exercise.variant && <span className="text-muted"> · {exercise.variant}</span>}
        </span>
        <span className="shrink-0 text-right text-sm font-bold text-accent">{targetText(te, lastWeight, unit)}</span>
      </button>
      {te.note && <p className="mt-1 text-xs text-muted">{te.note}</p>}
      <ProgressBar className="mt-2" value={(done / te.sets) * 100} label={`${done} de ${te.sets} series`} />

      {open && (
        <div className="mt-3 space-y-2">
          {marks && (
            <p className="text-xs text-muted">
              Mejor marca: {fmtNum(marks.maxWeight)} kg máx · 1RM est. {fmtNum(Math.round(epley1RM(marks.bestSet.weightKg, marks.bestSet.reps) * 10) / 10)} kg
            </p>
          )}
          {Array.from({ length: rows }, (_, i) => {
            const n = i + 1
            const log = logs.find((l) => l.setNumber === n)
            const prefill = history?.lastSets[i] ?? history?.lastSets[history.lastSets.length - 1]
            return (
              <SetRow
                key={n}
                n={n}
                log={log}
                prefill={prefill}
                repsHint={unit === 'seconds' ? 's' : repsLabel(te)}
                seconds={unit === 'seconds'}
                onSave={(w, r) => save(n, w, r)}
                canDelete={!busy && (!!log || (n === rows && rows > te.sets))}
                onDelete={() =>
                  run(async () => {
                    if (log) await deleteSet(log.id)
                    if (n === rows && rows > te.sets) setExtra((x) => Math.max(0, x - 1))
                  }, 'No se pudo borrar')
                }
              />
            )
          })}
          <button type="button" onClick={() => setExtra(extra + 1)} className="w-full rounded-xl border border-dashed border-line py-2 text-sm text-muted">
            + serie
          </button>
        </div>
      )}
    </div>
  )
}
