import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../../data/db'
import type { Intensity, TrainingBlock } from '../../data/types'
import { addDays, formatLong, todayStr } from '../../lib/dates'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { Chip, intensityLabel } from '../../ui/Chip'
import { Loading } from '../../ui/Loading'
import { toast } from '../../ui/toastStore'
import { useAction } from '../../ui/useAction'
import { Button, TextInput } from './controls'
import {
  WEEKDAYS,
  WEEKDAY_LETTERS,
  blockEndDate,
  createBlock,
  currentBlock,
  cycleBlockIntensity,
  deleteBlock,
  setBlockWeekLabel,
} from './routineData'

/** Abreviaturas para que las 7 columnas quepan en el móvil. */
const SHORT: Record<Intensity, string> = { heavy: 'Pes', moderate: 'Mod', light: 'Sua' }

function status(b: TrainingBlock, active: TrainingBlock | undefined, today: string): string {
  if (b.id === active?.id) return 'Actual'
  if (b.startDate > today) return 'Futuro'
  return blockEndDate(b) < today ? 'Pasado' : 'Sustituido'
}

export function BlockEditor() {
  const blocks = useLiveQuery(() => db.trainingBlocks.orderBy('startDate').toArray(), [])
  const [start, setStart] = useState(todayStr())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const { busy, run } = useAction()
  if (!blocks) return <Loading />

  const today = todayStr()
  const active = currentBlock(blocks, today)
  const shown =
    blocks.find((b) => b.id === selectedId) ??
    active ??
    blocks.find((b) => b.startDate > today) ??
    blocks[blocks.length - 1]
  const sameStart = blocks.find((b) => b.startDate === start)
  const lastEnd = blocks.map(blockEndDate).sort().pop()

  return (
    <div className="flex flex-col gap-4">
      {blocks.length > 1 && (
        <div className="flex flex-col gap-2" role="group" aria-label="Bloques">
          {blocks.map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={b.id === shown?.id}
              onClick={() => {
                setSelectedId(b.id)
                setConfirmId(null)
              }}
              className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3 py-1 text-left ${
                b.id === shown?.id ? 'border-accent' : 'border-line'
              }`}
            >
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span className="block text-sm font-medium">{b.name ?? 'Bloque'}</span>
                <span className="block text-xs text-muted">Desde {formatLong(b.startDate).toLowerCase()}</span>
              </span>
              <span className="shrink-0 text-xs text-muted">{status(b, active, today)}</span>
            </button>
          ))}
        </div>
      )}

      {shown ? (
        <Card key={shown.id} className="flex flex-col gap-4">
          <div>
            <h2 className="text-lg font-medium [overflow-wrap:anywhere]">{shown.name ?? 'Bloque'}</h2>
            <p className="text-sm text-muted">
              {formatLong(shown.startDate)} → {formatLong(blockEndDate(shown))} · {status(shown, active, today)}
            </p>
            <p className="text-xs text-muted">Toca un chip para cambiar la intensidad de ese día.</p>
            <p className="text-xs text-muted">Pes = Pesado · Mod = Moderado · Sua = Suave</p>
          </div>
          {shown.weeks.map((w, wi) => (
            <div key={wi} className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="shrink-0 text-sm text-muted">Semana {wi + 1}</span>
                <TextInput
                  key={w.label}
                  aria-label={`Etiqueta de la semana ${wi + 1}`}
                  defaultValue={w.label}
                  maxLength={40}
                  className="min-w-0"
                  onBlur={(e) => {
                    const v = e.currentTarget.value.trim()
                    if (v !== w.label) void runSafe(() => setBlockWeekLabel(db, shown.id, wi, v), 'No se pudo guardar')
                  }}
                />
              </div>
              {/* Sin la clase grid-cols-7: sus reglas globales son las del calendario. */}
              <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1">
                {WEEKDAYS.map((d) => {
                  const i = w.intensityPattern[d] ?? 'moderate'
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-label={`Semana ${wi + 1}, ${WEEKDAY_LETTERS[d - 1]}: ${intensityLabel[i]}`}
                      onClick={() => runSafe(() => cycleBlockIntensity(db, shown.id, wi, d), 'No se pudo guardar')}
                      className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1"
                    >
                      <span className="text-xs text-muted">{WEEKDAY_LETTERS[d - 1]}</span>
                      <Chip variant={i} className="w-full justify-center px-0 text-[11px]">
                        {SHORT[i]}
                      </Chip>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          {blocks.length > 1 &&
            (confirmId === shown.id ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-danger">Se borrará «{shown.name ?? 'Bloque'}» y sus intensidades.</p>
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
                        await deleteBlock(db, shown.id)
                        setConfirmId(null)
                        setSelectedId(null)
                      }, 'No se pudo borrar')
                    }
                  >
                    Sí, borrar
                  </Button>
                </div>
              </div>
            ) : (
              <Button kind="danger" onClick={() => setConfirmId(shown.id)}>
                Borrar este bloque
              </Button>
            ))}
        </Card>
      ) : (
        <p className="text-sm text-muted">No hay ningún bloque todavía.</p>
      )}

      <Card className="flex flex-col gap-3">
        <h3 className="font-medium">Crear bloque nuevo de 4 semanas</h3>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Empieza el
          <TextInput type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        {sameStart && (
          <p className="text-sm text-muted">{sameStart.name ?? 'Un bloque'} ya empieza ese día.</p>
        )}
        <Button
          kind="primary"
          disabled={busy || !start || !!sameStart}
          onClick={() =>
            run(async () => {
              const b = await createBlock(db, start)
              setSelectedId(b.id)
              setConfirmId(null)
              toast(`${b.name} creado: empieza el ${formatLong(b.startDate).toLowerCase()}`)
              window.scrollTo(0, 0)
            }, 'No se pudo crear')
          }
        >
          Crear bloque
        </Button>
        {lastEnd && <Button onClick={() => setStart(addDays(lastEnd, 1))}>Empezar justo después del último</Button>}
      </Card>
    </div>
  )
}
