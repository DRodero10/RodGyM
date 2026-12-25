import { useState } from 'react'
import { db } from '../../data/db'
import {
  applyImport,
  parseRoutineFile,
  previewImport,
  type PreviewDay,
  type RoutineFile,
} from '../../data/routineFile'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { Button } from './controls'

const HELP_URL = 'https://github.com/DRodero10/RodGyM/blob/main/docs/IMPORTAR-RUTINA.md'

interface Props {
  hasRoutine: boolean
  onBack: () => void
  onDone: (message: string, needsSplit: boolean) => void
}

export function ImportRoutine({ hasRoutine, onBack, onDone }: Props) {
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [routine, setRoutine] = useState<RoutineFile | null>(null)
  const [preview, setPreview] = useState<PreviewDay[]>([])
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const review = async (value: string) => {
    setConfirming(false)
    const r = parseRoutineFile(value)
    if (!r.ok) {
      setErrors(r.errors)
      setRoutine(null)
      return
    }
    setErrors([])
    setRoutine(r.routine)
    setPreview(await previewImport(r.routine, db))
  }

  const run = async (mode: 'replace' | 'add') => {
    if (!routine || busy) return
    setBusy(true)
    try {
      const { diasCreados, ejerciciosNuevos } = await applyImport(routine, db, mode)
      // Sin "semana", al reemplazar todos los días quedan en descanso: hay que avisarlo.
      const needsSplit = mode === 'replace' && !routine.semana
      onDone(
        `Rutina importada: ${diasCreados} ${diasCreados === 1 ? 'día' : 'días'}` +
          (ejerciciosNuevos ? ` y ${ejerciciosNuevos} ${ejerciciosNuevos === 1 ? 'ejercicio nuevo' : 'ejercicios nuevos'}.` : '.') +
          (needsSplit ? ' El archivo no dice qué toca cada día de la semana: asígnalo aquí para verlo en el calendario.' : ''),
        needsSplit,
      )
    } catch (e) {
      setErrors([`No se pudo importar: ${(e as Error).message}`])
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Button className="self-start" onClick={onBack}>
        ‹ Volver
      </Button>
      <h1 className="text-2xl font-semibold">Importar rutina</h1>
      <Card className="flex flex-col gap-3">
        <label className="flex flex-col gap-2 text-sm">
          <span className="font-medium">Elegir archivo .json</span>
          <input
            type="file"
            accept=".json,application/json"
            aria-label="Elegir archivo .json"
            className="text-sm"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              const input = e.target
              await runSafe(async () => {
                const t = await f.text()
                setText(t)
                await review(t)
              }, 'No se pudo leer el archivo')
              input.value = ''
            }}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">o pega aquí el texto que te dio la IA</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            aria-label="Texto de la rutina"
            className="w-full rounded-xl border border-line bg-bg p-3 font-mono text-xs text-fg"
          />
        </label>
        <Button kind="primary" disabled={!text.trim()} onClick={() => runSafe(() => review(text), 'No se pudo revisar')}>
          Revisar
        </Button>
        <a href={HELP_URL} target="_blank" rel="noopener noreferrer" className="text-sm text-accent underline">
          ¿Cómo pasar mi rutina con una IA?
        </a>
      </Card>

      {errors.length > 0 && (
        <Card className="flex flex-col gap-2 border-danger" role="alert">
          <h2 className="font-medium text-danger">No he podido leer la rutina</h2>
          <ul className="list-disc pl-5 text-sm">
            {errors.map((er, i) => (
              <li key={i}>{er}</li>
            ))}
          </ul>
        </Card>
      )}

      {routine && (
        <>
          <section className="flex flex-col gap-2" aria-label="Vista previa">
            <h2 className="font-medium">{routine.nombre ?? 'Vista previa'}</h2>
            {preview.map((d, i) => (
              <Card key={i} className="flex flex-col gap-1">
                <div className="font-medium">
                  {d.nombre}
                  {d.cardio && <span className="text-sm text-muted"> · cardio</span>}
                </div>
                <ul className="text-sm">
                  {d.ejercicios.map((x, j) => (
                    <li key={j} className="flex items-baseline justify-between gap-2 py-0.5">
                      <span>
                        {x.ex.nombre}
                        {x.ex.variante && <span className="text-muted"> · {x.ex.variante}</span>}
                        {!x.existing && (
                          <span className="ml-2 rounded-md border border-accent px-1 text-xs text-accent">nuevo</span>
                        )}
                      </span>
                      <span className="shrink-0 text-muted">
                        {x.ex.series}×{x.ex.repsMin === x.ex.repsMax ? x.ex.repsMin : `${x.ex.repsMin}-${x.ex.repsMax}`}
                        {x.ex.unidad === 'segundos' ? ' s' : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </section>
          {!hasRoutine ? (
            <Button kind="primary" disabled={busy} onClick={() => run('replace')}>
              Importar
            </Button>
          ) : confirming ? (
            <Card className="flex flex-col gap-2">
              <p className="text-sm text-danger">
                Se borrarán tus días, ejercicios de plantilla y el split actual. Tu historial se conserva.
              </p>
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => setConfirming(false)}>
                  Cancelar
                </Button>
                <Button kind="danger" className="flex-1" disabled={busy} onClick={() => run('replace')}>
                  Sí, reemplazar
                </Button>
              </div>
            </Card>
          ) : (
            <div className="flex flex-col gap-2">
              <Button kind="danger" disabled={busy} onClick={() => setConfirming(true)}>
                Reemplazar mi rutina
              </Button>
              <Button kind="primary" disabled={busy} onClick={() => run('add')}>
                Añadir a mi rutina
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
