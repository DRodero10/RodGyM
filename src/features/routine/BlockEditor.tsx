import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../../data/db'
import { addDays, diffDays, formatLong, todayStr } from '../../lib/dates'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { Chip, intensityLabel } from '../../ui/Chip'
import { Loading } from '../../ui/Loading'
import { useAction } from '../../ui/useAction'
import { Button, TextInput } from './controls'
import {
  WEEKDAYS,
  WEEKDAY_LETTERS,
  blockEndDate,
  createBlock,
  cycleBlockIntensity,
  deleteBlock,
  setBlockWeekLabel,
} from './routineData'

export function BlockEditor() {
  const blocks = useLiveQuery(() => db.trainingBlocks.orderBy('startDate').toArray(), [])
  const [start, setStart] = useState(todayStr())
  const { busy, run } = useAction()
  if (!blocks) return <Loading />

  const today = todayStr()
  const active =
    [...blocks].reverse().find((b) => diffDays(b.startDate, today) >= 0 && today <= blockEndDate(b)) ??
    blocks[blocks.length - 1]

  return (
    <div className="flex flex-col gap-4">
      {active ? (
        <Card className="flex flex-col gap-4">
          <div>
            <h2 className="text-lg font-medium">{active.name ?? 'Bloque'}</h2>
            <p className="text-sm text-muted">
              {formatLong(active.startDate)} → {formatLong(blockEndDate(active))}
            </p>
            <p className="text-xs text-muted">Toca un chip para cambiar la intensidad de ese día.</p>
          </div>
          {active.weeks.map((w, wi) => (
            <div key={wi} className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted">Semana {wi + 1}</span>
                <TextInput
                  key={w.label}
                  aria-label={`Etiqueta de la semana ${wi + 1}`}
                  defaultValue={w.label}
                  onBlur={(e) => {
                    const v = e.currentTarget.value.trim()
                    if (v !== w.label) void runSafe(() => setBlockWeekLabel(db, active.id, wi, v), 'No se pudo guardar')
                  }}
                />
              </div>
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAYS.map((d) => {
                  const i = w.intensityPattern[d] ?? 'moderate'
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-label={`Semana ${wi + 1}, ${WEEKDAY_LETTERS[d - 1]}: ${intensityLabel[i]}`}
                      onClick={() => runSafe(() => cycleBlockIntensity(db, active.id, wi, d), 'No se pudo guardar')}
                      className="flex min-h-14 flex-col items-center justify-center gap-1"
                    >
                      <span className="text-xs text-muted">{WEEKDAY_LETTERS[d - 1]}</span>
                      <Chip variant={i} className="px-1.5 text-[10px]">
                        {intensityLabel[i]}
                      </Chip>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          {blocks.length > 1 && (
            <Button kind="danger" disabled={busy} onClick={() => run(() => deleteBlock(db, active.id), 'No se pudo borrar')}>
              Borrar este bloque
            </Button>
          )}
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
        <Button kind="primary" disabled={busy || !start} onClick={() => run(() => createBlock(db, start), 'No se pudo crear')}>
          Crear bloque
        </Button>
        {active && (
          <Button onClick={() => setStart(addDays(blockEndDate(active), 1))}>
            Empezar justo después del actual
          </Button>
        )}
      </Card>
    </div>
  )
}
