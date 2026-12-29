import { useMemo, useState } from 'react'
import type { DateStr, Exercise, SetLog, WorkoutSession } from '../../data/types'
import { addDays } from '../../lib/dates'
import { MUSCLES, muscleLevel, setsByMuscle, type Muscle } from '../../lib/stats'
import { Card } from '../../ui/Card'
import { BodyMap, LEVEL_FILL } from './BodyMap'

const PERIODS = [
  { days: 7, label: '7 días' },
  { days: 30, label: '30 días' },
  { days: 90, label: '3 meses' },
]

const setsText = (n: number) => (n === 1 ? '1 serie' : `${n} series`)

interface Props {
  sets: SetLog[]
  sessions: WorkoutSession[]
  exercises: Exercise[]
  today: DateStr
}

export function MuscleCard({ sets: setLogs, sessions, exercises, today }: Props) {
  const [days, setDays] = useState(30)
  const [selected, setSelected] = useState<Muscle | null>(null)
  const { sets, other } = useMemo(
    () => setsByMuscle(setLogs, sessions, exercises, addDays(today, 1 - days), today),
    [setLogs, sessions, exercises, today, days],
  )
  const max = Math.max(...MUSCLES.map((m) => sets[m]))
  const ranking = [...MUSCLES].sort((a, b) => sets[b] - sets[a])
  const toggle = (m: Muscle) => setSelected(selected === m ? null : m)

  return (
    <Card>
      <h2 className="text-lg font-semibold">Músculos trabajados</h2>
      <p className="text-xs text-muted">Cuanto más intenso el color, más series</p>

      <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Periodo">
        {PERIODS.map((p) => (
          <button
            key={p.days}
            type="button"
            aria-pressed={days === p.days}
            onClick={() => setDays(p.days)}
            className={`min-h-11 rounded-full border text-sm font-semibold ${
              days === p.days ? 'border-accent bg-accent text-accent-fg' : 'border-line text-muted'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        <BodyMap sets={sets} max={max} selected={selected} onSelect={toggle} />
      </div>

      <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
        <span>Menos</span>
        {LEVEL_FILL.map((fill) => (
          <span key={fill} aria-hidden="true" className="h-2.5 w-5 rounded-sm" style={{ background: fill }} />
        ))}
        <span>Más</span>
      </div>

      <p className="mt-3 min-h-6 text-center text-sm" aria-live="polite">
        {selected ? (
          <>
            <span className="font-bold">{selected}</span> · {setsText(sets[selected])}
          </>
        ) : (
          <span className="text-muted">
            {max === 0 ? 'Sin series apuntadas en este periodo' : 'Toca un músculo para ver sus series'}
          </span>
        )}
      </p>

      <ol className="mt-2 grid grid-flow-col grid-cols-2 grid-rows-5 gap-x-3 border-t border-line pt-2" aria-label="Series por músculo">
        {ranking.map((m) => (
          <li key={m} className="min-w-0">
            <button
              type="button"
              aria-pressed={selected === m}
              onClick={() => toggle(m)}
              className={`min-h-11 w-full rounded-lg px-1.5 text-left ${selected === m ? 'bg-line' : ''}`}
            >
              <span className="flex items-baseline justify-between gap-2 text-sm">
                <span className={`truncate ${sets[m] ? '' : 'text-muted'}`}>{m}</span>
                <span className={`num font-semibold ${sets[m] ? '' : 'text-muted'}`}>
                  {sets[m]}
                  <span className="sr-only"> series</span>
                </span>
              </span>
              <span aria-hidden="true" className="mt-1 block h-1 overflow-hidden rounded-full bg-bg">
                <span
                  className="block h-full rounded-full transition-[width,background-color] duration-500"
                  style={{ width: `${max ? (sets[m] / max) * 100 : 0}%`, background: LEVEL_FILL[muscleLevel(sets[m], max)] }}
                />
              </span>
            </button>
          </li>
        ))}
      </ol>

      {other > 0 && (
        <p className="mt-2 text-xs text-muted">
          Aparte: {setsText(other)} sin músculo concreto (cardio, cuerpo completo o ejercicios eliminados).
        </p>
      )}
    </Card>
  )
}
