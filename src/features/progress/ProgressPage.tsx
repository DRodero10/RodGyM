import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { Card } from '../../ui/Card'
import { Loading } from '../../ui/Loading'
import { todayStr } from '../../lib/dates'
import {
  bestOf,
  changeSinceFirst,
  exerciseProgress,
  mainValue,
  mostTrained,
  recentRecords,
  summarize,
  trainedDates,
  weeklyCounts,
  weeklyGoal,
  type ExerciseProgress,
  type RecentRecord,
} from '../../lib/stats'
import { ExerciseChart } from './ExerciseChart'
import { MuscleCard } from './MuscleCard'
import { WeeklyChart } from './WeeklyChart'
import { fullDate, num, shortDate, unitOf, withUnit } from './format'

const title = 'text-lg font-semibold'
const RECORDS_SHOWN = 5

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <Card className="flex flex-col p-3">
      <dd className="order-first text-3xl font-bold leading-none">{value}</dd>
      <dt className="mt-1.5 text-xs leading-tight text-muted">{label}</dt>
    </Card>
  )
}

function Mark({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-line p-2.5">
      <dt className="text-xs leading-tight text-muted">{label}</dt>
      <dd className="mt-1 text-base font-bold leading-tight">{value}</dd>
      {note && <dd className="mt-0.5 text-[11px] text-muted">{note}</dd>}
    </div>
  )
}

function ExerciseStats({ exercise }: { exercise: ExerciseProgress }) {
  const { metric, points } = exercise
  const main = bestOf(points, (p) => mainValue(metric, p))!
  const oneRm = metric === 'weight' ? bestOf(points, (p) => p.best1RM) : null
  const change = changeSinceFirst(metric, points)
  const sign = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '')
  const mainTitle = { weight: 'Récord de peso', reps: 'Récord de reps', seconds: 'Mayor tiempo' }[metric]

  return (
    <dl className={`mt-2 grid gap-2 ${oneRm ? 'grid-cols-3' : 'grid-cols-2'}`}>
      <Mark label={mainTitle} value={withUnit(main.value, metric)} note={fullDate(main.date)} />
      {oneRm && <Mark label="Mejor 1RM estimado" value={withUnit(oneRm.value, '1rm')} note={fullDate(oneRm.date)} />}
      <Mark
        label="Desde la 1.ª sesión"
        value={change ? `${sign(change.delta)}${withUnit(Math.abs(change.delta), metric)}` : '—'}
        note={
          change
            ? change.percent === null
              ? undefined
              : `${sign(change.percent)}${num(Math.abs(change.percent))} %`
            : 'Falta otro día'
        }
      />
    </dl>
  )
}

const recordKind: Record<RecentRecord['kind'], string> = {
  weight: 'Peso',
  '1rm': '1RM estimado',
  reps: 'Repeticiones',
  seconds: 'Tiempo',
}

export function ProgressPage() {
  const today = todayStr()
  // El ejercicio elegido va en la URL (?e=...) para conservarlo al volver.
  const [params, setParams] = useSearchParams()
  const [allRecords, setAllRecords] = useState(false)

  const data = useLiveQuery(async () => {
    const [sessions, sets, exercises, weeklySplit, dayTemplates] = await Promise.all([
      db.workoutSessions.toArray(),
      db.setLogs.toArray(),
      db.exercises.toArray(),
      db.weeklySplit.toArray(),
      db.dayTemplates.toArray(),
    ])
    return { sessions, sets, exercises, weeklySplit, dayTemplates }
  }, [])

  const view = useMemo(() => {
    if (!data) return null
    const dates = trainedDates(data.sessions, today)
    const goal = weeklyGoal(data.weeklySplit, data.dayTemplates)
    const list = exerciseProgress(data.sessions, data.sets, data.exercises, today)
    return {
      goal,
      list,
      summary: summarize(dates, goal, today),
      weeks: weeklyCounts(dates, today),
      records: recentRecords(list, today),
    }
  }, [data, today])

  if (!view) return <Loading />

  const { summary, weeks, goal, list, records } = view
  const heading = <h1 className="text-2xl font-semibold">Progreso</h1>

  if (summary.total === 0 && list.length === 0) {
    return (
      <div className="space-y-4">
        {heading}
        <Card className="text-center">
          <h2 className="text-xl font-semibold">Aún no hay datos</h2>
          <p className="mt-2 text-sm text-muted">
            Cuando apuntes tus entrenos verás aquí tu constancia semanal, la evolución de peso de cada ejercicio y tus
            récords.
          </p>
          <Link
            to="/hoy"
            className="mt-4 inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-fg"
          >
            Ir al entreno de hoy
          </Link>
        </Card>
      </div>
    )
  }

  const selected = list.find((e) => e.id === params.get('e')) ?? mostTrained(list)

  return (
    <div className="space-y-4">
      {heading}

      <dl className="grid grid-cols-3 gap-2" aria-label="Resumen">
        <Stat value={summary.monthDays} label="Días entrenados este mes" />
        <Stat value={summary.streak} label={summary.streak === 1 ? 'Semana de racha' : 'Semanas de racha'} />
        <Stat value={summary.total} label={summary.total === 1 ? 'Entreno en total' : 'Entrenos en total'} />
      </dl>

      <MuscleCard sets={data!.sets} sessions={data!.sessions} exercises={data!.exercises} today={today} />

      <Card>
        <h2 className={title}>Constancia</h2>
        <p className="mb-2 text-xs text-muted">
          Días por semana, últimas 12{goal > 0 ? ` · meta: ${goal}` : ''} · la racha{' '}
          {goal > 0 ? 'cuenta las semanas que la cumples' : 'cuenta las semanas con algún entreno'}
        </p>
        <WeeklyChart weeks={weeks} goal={goal} />
      </Card>

      <Card>
        <h2 className={title}>Progreso por ejercicio</h2>
        {selected ? (
          <>
            <select
              aria-label="Ejercicio"
              value={selected.id}
              onChange={(e) => setParams({ e: e.target.value }, { replace: true })}
              className="mt-3 mb-3 min-h-11 w-full min-w-0 rounded-xl border border-line bg-bg pl-3"
            >
              {list.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <ExerciseChart key={selected.id} exercise={selected} />
            <ExerciseStats exercise={selected} />
          </>
        ) : (
          <p className="mt-2 text-sm text-muted">Apunta el peso y las repeticiones de tus series para ver su evolución.</p>
        )}
      </Card>

      <Card>
        <h2 className={title}>Récords recientes</h2>
        <p className="text-xs text-muted">Últimos 30 días</p>
        {records.length ? (
          <ul className="mt-2 divide-y divide-line">
            {(allRecords ? records : records.slice(0, RECORDS_SHOWN)).map((r) => (
              <li key={r.exerciseId} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium [overflow-wrap:anywhere]">{r.name}</div>
                  <div className="text-xs text-muted">
                    {recordKind[r.kind]} · {shortDate(r.date)}
                  </div>
                </div>
                <div className="num shrink-0 text-right text-sm">
                  <span className="text-muted">{num(r.previous)} → </span>
                  <span className="font-bold text-accent">
                    {num(r.value)} {unitOf[r.kind]}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">Sin récords nuevos por ahora. Sigue sumando: el próximo está cerca.</p>
        )}
        {records.length > RECORDS_SHOWN && (
          <button
            type="button"
            onClick={() => setAllRecords(!allRecords)}
            aria-expanded={allRecords}
            className="mt-2 min-h-11 w-full rounded-xl border border-line text-sm font-medium"
          >
            {allRecords ? 'Ver menos' : `Ver todos (${records.length})`}
          </button>
        )}
      </Card>
    </div>
  )
}
