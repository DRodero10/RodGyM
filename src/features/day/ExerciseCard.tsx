import { useEffect, useState } from 'react'
import type { Exercise, SetLog, TemplateExercise, DateStr } from '../../data/types'
import { epley1RM } from '../../lib/calc'
import { runSafe } from '../../lib/runSafe'
import { ProgressBar } from '../../ui/ProgressBar'
import { useAction } from '../../ui/useAction'
import { fmtNum, initialReps, parseNum, parseReps, repsLabel, stepReps, targetText } from './dayLogic'
import { deleteSet, saveSet, type ExerciseHistory } from './sessionRepo'

interface Props {
  te: TemplateExercise
  exercise: Exercise
  date: DateStr
  dayTemplateId: string
  logs: SetLog[]
  history: ExerciseHistory | undefined
  defaultReps: number
}

// La unidad va debajo del número, no al lado: así "102,5" cabe entre los botones a 360 px.
const inputCls =
  'h-11 w-full min-w-0 rounded-xl border bg-bg px-0.5 pb-3 text-center text-xl font-semibold text-fg outline-none focus:border-accent'
const unitCls = 'pointer-events-none absolute inset-x-0 bottom-0.5 text-center text-[10px] leading-3 text-muted'
const squareCls = 'size-11 shrink-0 self-center rounded-xl border text-xl'

/** Lo escrito en una serie y aún sin guardar (se conserva al cerrar el ejercicio). */
interface Draft {
  w?: string
  r?: string
}

function SetRow({
  n, log, prefill, prefillReps, draft, onDraft, onSave, onDelete, canDelete, repsHint, seconds,
}: {
  seconds: boolean
  n: number
  log: SetLog | undefined
  prefill: { weightKg: number } | undefined
  prefillReps: number | undefined
  draft: Draft | undefined
  onDraft: (d: Draft) => void
  repsHint: string
  onSave: (w: number, r: number) => void
  onDelete: () => void
  canDelete: boolean
}) {
  const w = draft?.w ?? fmtNum(log?.weightKg ?? prefill?.weightKg ?? 0).replace(/^0$/, '')
  const r = draft?.r ?? String(log?.reps ?? prefillReps ?? '')
  const wn = parseNum(w)
  const rn = parseReps(r)
  const wBad = w.trim() !== '' && wn === undefined
  const rBad = r.trim() !== '' && rn === undefined
  const valid = rn !== undefined && !wBad && (wn !== undefined || seconds)
  const step = (d: number) => onDraft({ w: fmtNum(Math.max(0, (wn ?? 0) + d)) })
  const stepR = (d: -1 | 1) => onDraft({ r: String(stepReps(rn, d, seconds ? 'seconds' : 'reps')) })
  const stepName = seconds ? '5 segundos' : '1 repetición'
  const saved = !!log && valid && log.weightKg === (wn ?? 0) && log.reps === rn
  const border = (bad: boolean) => (bad ? 'border-danger' : 'border-line')
  return (
    <div className="flex gap-1.5 border-t border-line/50 pt-3">
      <span className="w-4 shrink-0 self-center text-center text-xs text-muted">{n}</span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex gap-1.5">
          <button type="button" aria-label="Restar 2,5 kg" onClick={() => step(-2.5)} className={`${squareCls} border-line text-muted`}>−</button>
          <div className="relative min-w-0 flex-1">
            <input aria-label={`Peso serie ${n} (kg)`} aria-invalid={wBad} inputMode="decimal" placeholder="—" value={w} onChange={(e) => onDraft({ w: e.target.value })} className={`${inputCls} ${border(wBad)}`} />
            <span aria-hidden className={unitCls}>kg</span>
          </div>
          <button type="button" aria-label="Sumar 2,5 kg" onClick={() => step(2.5)} className={`${squareCls} border-line text-muted`}>+</button>
          <button type="button" aria-label={`Borrar serie ${n}`} disabled={!canDelete} onClick={onDelete} className={`${squareCls} ml-0.5 border-transparent text-muted disabled:opacity-30`}>✕</button>
        </div>
        <div className="flex gap-1.5">
          <button type="button" aria-label={`Restar ${stepName}`} onClick={() => stepR(-1)} className={`${squareCls} border-line text-muted`}>−</button>
          <div className="relative min-w-0 flex-1">
            <input aria-label={`${seconds ? 'Segundos' : 'Repeticiones'} serie ${n}`} aria-invalid={rBad} inputMode="numeric" placeholder={repsHint} value={r} onChange={(e) => onDraft({ r: e.target.value })} className={`${inputCls} ${border(rBad)}`} />
            <span aria-hidden className={unitCls}>{seconds ? 's' : 'reps'}</span>
          </div>
          <button type="button" aria-label={`Sumar ${stepName}`} onClick={() => stepR(1)} className={`${squareCls} border-line text-muted`}>+</button>
          <button
            type="button"
            aria-label={`Guardar serie ${n}`}
            disabled={!valid}
            onClick={() => valid && onSave(wn ?? 0, rn!)}
            className={`${squareCls} ml-0.5 border-accent font-bold disabled:opacity-30 ${saved ? 'animate-pop bg-accent text-accent-fg' : 'text-accent'}`}
          >
            ✓
          </button>
        </div>
      </div>
    </div>
  )
}

export function ExerciseCard({ te, exercise, date, dayTemplateId, logs, history, defaultReps }: Props) {
  const [open, setOpen] = useState(false)
  const [extra, setExtra] = useState(0)
  const [drafts, setDrafts] = useState<Record<number, Draft>>({})
  // Al quitar una serie se guarda su hueco un instante: así nada sube bajo el dedo (doble toque).
  const [gap, setGap] = useState(false)
  useEffect(() => {
    if (!gap) return
    const timer = setTimeout(() => setGap(false), 400)
    return () => clearTimeout(timer)
  }, [gap])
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
    <div className="min-w-0 py-3">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="block min-h-11 w-full min-w-0 text-left [overflow-wrap:anywhere]">
        <span className="block">
          <span className="font-bold">{exercise.name}</span>
          {exercise.variant && <span className="text-muted"> · {exercise.variant}</span>}
        </span>
        <span className="num mt-0.5 block text-sm font-semibold text-accent">{targetText(te, lastWeight, unit)}</span>
      </button>
      {te.note && <p className="mt-1 text-xs text-muted">{te.note}</p>}
      <ProgressBar
        className="mt-2"
        value={(done / te.sets) * 100}
        label={done > te.sets ? `${done} series (${te.sets} objetivo)` : `${done} de ${te.sets} series`}
      />

      {open && (
        <div className="animate-fade-in mt-3 space-y-3">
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
                prefillReps={initialReps(unit, te, defaultReps, prefill?.reps)}
                draft={drafts[n]}
                onDraft={(d) => setDrafts((all) => ({ ...all, [n]: { ...all[n], ...d } }))}
                repsHint={unit === 'seconds' ? 's' : repsLabel(te)}
                seconds={unit === 'seconds'}
                onSave={(w, r) => save(n, w, r)}
                canDelete={!busy && (!!log || (n === rows && rows > te.sets))}
                onDelete={() =>
                  run(async () => {
                    if (log) await deleteSet(log.id)
                    setDrafts(({ [n]: _gone, ...rest }) => rest)
                    if (n === rows && rows > te.sets) {
                      setGap(true)
                      setExtra(Math.max(0, rows - 1 - te.sets))
                    }
                  }, 'No se pudo borrar')
                }
              />
            )
          })}
          {/* Mismo alto que una fila de serie. */}
          {gap && <div aria-hidden className="h-[6.6875rem]" />}
          <button
            type="button"
            onClick={() => {
              setGap(false)
              setExtra(rows - te.sets + 1)
            }}
            className="min-h-11 w-full rounded-xl border border-dashed border-line text-sm text-muted"
          >
            + serie
          </button>
        </div>
      )}
    </div>
  )
}
