import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { loadPlan } from '../../data/planData'
import type { DateStr } from '../../data/types'
import { addDays, formatLong, todayStr, weekdayOf } from '../../lib/dates'
import { weekStart } from '../../lib/stats'
import { Card } from '../../ui/Card'
import { CardTitle } from '../../ui/CardTitle'
import { DumbbellIcon } from '../../ui/icons'
import { Loading } from '../../ui/Loading'
import { ProgressBar } from '../../ui/ProgressBar'
import { Mark } from '../calendar/CalendarPage'
import type { DayCell } from '../calendar/grid'
import { PillsCard } from '../health/PillsCard'
import { WaterCard } from '../health/WaterCard'
import { HealthSection } from './HealthSection'
import { buildWeek, greeting, setProgress } from './week'

/** Fecha y hora actuales, al día al volver a la app. */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const update = () => setNow(new Date())
    const timer = setInterval(update, 60_000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return now
}

async function loadHome(today: DateStr) {
  const monday = weekStart(today)
  const [{ plan, startDate }, sessions, exercises] = await Promise.all([
    loadPlan(db, today),
    db.workoutSessions.where('date').between(monday, addDays(monday, 6), true, true).toArray(),
    db.exercises.toArray(),
  ])
  const week = buildWeek(today, plan, plan.dayTemplates, sessions, startDate)
  const templateId = week.find((d) => d.date === today)!.dayTemplateId
  const template = plan.dayTemplates.find((t) => t.id === templateId)
  const known = new Set(exercises.map((e) => e.id))
  const items = template
    ? (await db.templateExercises.where('dayTemplateId').equals(template.id).toArray()).filter((t) => known.has(t.exerciseId))
    : []
  const session = sessions.find((s) => s.date === today)
  const logs = session ? await db.setLogs.where('sessionId').equals(session.id).toArray() : []
  return {
    today,
    week,
    hasRoutine: plan.dayTemplates.length > 0,
    template,
    exerciseCount: items.length,
    sets: setProgress(items, logs),
    session,
    started: logs.length > 0 || session?.status === 'done' || session?.status === 'partial',
  }
}

type HomeData = Awaited<ReturnType<typeof loadHome>>

const statusLabel = { done: 'hecho', partial: 'a medias', skipped: 'no entrené' }

function WeekDay({ cell }: { cell: DayCell }) {
  const name = cell.nameLines[0] ?? 'Descanso'
  return (
    <Link
      to={`/dia/${cell.date}`}
      aria-label={`${formatLong(cell.date)}: ${name}${cell.status ? `, ${statusLabel[cell.status]}` : ''}`}
      aria-current={cell.isToday ? 'date' : undefined}
      className={`flex min-h-20 min-w-0 flex-col items-center justify-between rounded-xl border py-1.5 ${
        cell.isToday ? 'border-accent bg-track' : 'border-transparent'
      } ${cell.isBeforeStart ? 'opacity-50' : ''}`}
    >
      <span aria-hidden className="text-[11px] font-semibold text-muted">
        {'LMXJVSD'[weekdayOf(cell.date) - 1]}
      </span>
      <span className="text-base font-bold leading-none">{cell.day}</span>
      <span aria-hidden className="flex h-4 items-center">
        {cell.status ? (
          <Mark status={cell.status} />
        ) : (
          <span className={`size-1.5 rounded-full ${cell.dayTemplateId ? 'bg-accent' : 'bg-line'}`} />
        )}
      </span>
      <span aria-hidden className="w-full truncate px-px text-center text-[9px] text-muted">
        {name}
      </span>
    </Link>
  )
}

function TodayCard({ data }: { data: HomeData }) {
  const { today, template, hasRoutine, exerciseCount, sets, session, started } = data
  const button = 'mt-4 flex min-h-12 items-center justify-center rounded-xl px-4 font-bold'
  if (!hasRoutine) {
    return (
      <Card>
        <h2 className="text-xl">Aún no tienes rutina</h2>
        <p className="mt-1 text-sm text-muted">Crea tu rutina para ver aquí qué toca cada día.</p>
        <Link to="/rutina" className={`${button} bg-accent text-accent-fg`}>
          Crear mi rutina
        </Link>
      </Card>
    )
  }
  return (
    <Card>
      <CardTitle as="p" tone="accent" Icon={DumbbellIcon}>
        Entreno de hoy
      </CardTitle>
      <h2 className="mt-2 text-2xl">{template?.name ?? 'Descanso'}</h2>
      {template ? (
        <p className="mt-1 text-sm text-muted">
          {exerciseCount} {exerciseCount === 1 ? 'ejercicio' : 'ejercicios'}
          {template.hasCardio ? ' · cardio' : ''}
          {session?.status === 'done' ? ' · hecho ✓' : session?.status === 'skipped' ? ' · marcado como no entrené' : ''}
        </p>
      ) : (
        <p className="mt-1 text-sm text-muted">Hoy toca recuperar.</p>
      )}
      {template && started && sets.total > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-sm font-medium">
            {sets.done} de {sets.total} series
          </p>
          <ProgressBar value={(sets.done / sets.total) * 100} label="Series de hoy" />
        </div>
      )}
      <Link to={`/dia/${today}`} className={`${button} ${template ? 'bg-accent text-accent-fg' : 'border border-line'}`}>
        {template ? (started ? 'Seguir' : 'Empezar') : 'Ver el día'}
      </Link>
    </Card>
  )
}

export function HomePage() {
  const now = useNow()
  const today = todayStr(now)
  const data = useLiveQuery(() => loadHome(today), [today])

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl">{greeting(now.getHours())}</h1>
        <p className="text-sm text-muted">{formatLong(today)}</p>
      </header>

      {data ? (
        <>
          <Card className="px-1 py-3">
            <div className="flex items-center justify-between px-2">
              <h2 className="text-sm">Esta semana</h2>
              <Link to="/calendario" className="flex min-h-11 items-center text-sm font-semibold text-accent">
                Ver mes ›
              </Link>
            </div>
            <div className="grid auto-cols-fr grid-flow-col gap-px">
              {data.week.map((cell) => (
                <WeekDay key={cell.date} cell={cell} />
              ))}
            </div>
          </Card>

          <TodayCard data={data} />

          <WaterCard />
          <PillsCard />

          <HealthSection />
        </>
      ) : (
        <Loading />
      )}
    </div>
  )
}
