import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { MUSCLE_GROUPS } from '../../data/catalog'
import { db } from '../../data/db'
import { MAX_NAME } from '../../data/routineFile'
import { Card } from '../../ui/Card'
import { useAction } from '../../ui/useAction'
import { Button, TextInput } from './controls'
import { createCustomExercise } from './routineData'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function ExercisePicker({
  onPick,
  onClose,
}: {
  onPick: (exerciseId: string) => void
  onClose: () => void
}) {
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('')
  const [custom, setCustom] = useState(false)
  const [cName, setCName] = useState('')
  const [cVariant, setCVariant] = useState('')
  const [cGroup, setCGroup] = useState<string>(MUSCLE_GROUPS[0])

  const { busy, run } = useAction()
  const root = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const loaded = exercises !== undefined

  // En un día largo el selector se abre fuera de la vista. Se espera a tener la lista (su alto final).
  useEffect(() => {
    if (!loaded) return
    root.current?.scrollIntoView({ block: 'start' })
    search.current?.focus({ preventScroll: true })
  }, [loaded])

  const nq = norm(q)
  const list = (exercises ?? [])
    .filter((e) => (!group || e.muscleGroup === group) && norm(`${e.name} ${e.variant ?? ''}`).includes(nq))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  return (
    <div ref={root} className="scroll-mt-[calc(1rem+env(safe-area-inset-top))]">
    <Card className="flex flex-col gap-3 border-accent">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">Añadir ejercicio</h3>
        <Button onClick={onClose}>Cerrar</Button>
      </div>
      {custom ? (
        <div className="flex flex-col gap-2">
          <TextInput placeholder="Nombre" maxLength={MAX_NAME} value={cName} onChange={(e) => setCName(e.target.value)} />
          <TextInput
            placeholder="Variante (opcional)"
            maxLength={MAX_NAME}
            value={cVariant}
            onChange={(e) => setCVariant(e.target.value)}
          />
          <select
            aria-label="Grupo muscular"
            value={cGroup}
            onChange={(e) => setCGroup(e.target.value)}
            className="min-h-11 rounded-xl border border-line bg-bg px-3"
          >
            {MUSCLE_GROUPS.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setCustom(false)}>
              Volver
            </Button>
            <Button
              kind="primary"
              className="flex-1"
              disabled={busy || !cName.trim()}
              onClick={() =>
                run(async () => {
                  const ex = await createCustomExercise(db, {
                    name: cName,
                    variant: cVariant,
                    muscleGroup: cGroup,
                  })
                  onPick(ex.id)
                }, 'No se pudo crear')
              }
            >
              Crear y añadir
            </Button>
          </div>
        </div>
      ) : (
        <>
          <TextInput
            ref={search}
            placeholder="Buscar ejercicio"
            aria-label="Buscar ejercicio"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {['', ...MUSCLE_GROUPS].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                className={`min-h-9 shrink-0 rounded-full border px-3 text-sm ${
                  group === g ? 'border-accent bg-accent text-accent-fg' : 'border-line text-fg'
                }`}
              >
                {g || 'Todos'}
              </button>
            ))}
          </div>
          <ul className="flex max-h-72 flex-col overflow-y-auto">
            {list.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => onPick(e.id)}
                  className="flex min-h-12 w-full min-w-0 flex-col justify-center border-b border-line py-1 text-left [overflow-wrap:anywhere]"
                >
                  <span>
                    {e.name}
                    {e.variant ? ` · ${e.variant}` : ''}
                  </span>
                  <span className="text-xs text-muted">{e.muscleGroup}</span>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="py-3 text-sm text-muted">Sin resultados.</li>}
          </ul>
          <Button
            onClick={() => {
              setCName(q.slice(0, MAX_NAME))
              setCustom(true)
            }}
          >
            Crear ejercicio propio
          </Button>
        </>
      )}
    </Card>
    </div>
  )
}
