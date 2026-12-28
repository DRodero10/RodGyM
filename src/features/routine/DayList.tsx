import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../../data/db'
import { MAX_NAME } from '../../data/routineFile'
import { Card } from '../../ui/Card'
import { Loading } from '../../ui/Loading'
import { useAction } from '../../ui/useAction'
import { Button, TextInput } from './controls'
import {
  DUPLICATE_DAY,
  createDayTemplate,
  deleteDayTemplate,
  isDayNameTaken,
  listDayTemplates,
  moveDayTemplate,
} from './routineData'

export function DayList({ onOpen }: { onOpen: (id: string) => void }) {
  const templates = useLiveQuery(() => listDayTemplates(db), [])
  const counts = useLiveQuery(async () => {
    const all = await db.templateExercises.toArray()
    const m: Record<string, number> = {}
    for (const t of all) m[t.dayTemplateId] = (m[t.dayTemplateId] ?? 0) + 1
    return m
  }, [])
  const [name, setName] = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const { busy, run } = useAction()

  if (!templates) return <Loading />
  const duplicate = name.trim() !== '' && isDayNameTaken(templates, name.trim())
  const move = (id: string, dir: -1 | 1) => run(() => moveDayTemplate(db, id, dir), 'No se pudo mover')

  return (
    <div className="flex flex-col gap-3">
      {templates.map((t, i) => (
        <Card key={t.id} className="flex flex-col gap-3">
          <button type="button" className="flex min-h-11 min-w-0 flex-col text-left [overflow-wrap:anywhere]" onClick={() => onOpen(t.id)}>
            <span className="text-lg font-medium">{t.name}</span>
            <span className="text-sm text-muted">
              {counts?.[t.id] ?? 0} ejercicios{t.hasCardio ? ' · lleva cardio' : ''}
            </span>
          </button>
          {confirmId === t.id ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-danger">
                Se borrarán sus ejercicios y quedará como descanso en el split.
              </p>
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => setConfirmId(null)}>
                  Cancelar
                </Button>
                <Button
                  kind="danger"
                  className="flex-1"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await deleteDayTemplate(db, t.id)
                      setConfirmId(null)
                    }, 'No se pudo borrar')
                  }
                >
                  Borrar
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button className="flex-1" onClick={() => onOpen(t.id)}>
                Editar
              </Button>
              <Button aria-label="Subir" disabled={i === 0} className="w-11 px-0" onClick={() => move(t.id, -1)}>
                ↑
              </Button>
              <Button aria-label="Bajar" disabled={i === templates.length - 1} className="w-11 px-0" onClick={() => move(t.id, 1)}>
                ↓
              </Button>
              <Button kind="danger" onClick={() => setConfirmId(t.id)}>
                Borrar
              </Button>
            </div>
          )}
        </Card>
      ))}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (duplicate) return
          void run(async () => {
            const t = await createDayTemplate(db, name)
            setName('')
            onOpen(t.id)
          }, 'No se pudo crear')
        }}
      >
        <TextInput
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nuevo tipo de día"
          aria-label="Nombre del nuevo tipo de día"
          aria-invalid={duplicate}
          maxLength={MAX_NAME}
          className="min-w-0 flex-1"
        />
        <Button kind="primary" className="shrink-0 whitespace-nowrap" disabled={busy || duplicate} onClick={(e) => e.currentTarget.form?.requestSubmit()}>
          Crear
        </Button>
      </form>
      {duplicate && (
        <p role="alert" className="text-sm text-danger">
          {DUPLICATE_DAY}.
        </p>
      )}
    </div>
  )
}
