import { useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { Card } from '../../ui/Card'
import { Chip } from '../../ui/Chip'
import { Loading } from '../../ui/Loading'
import { ProgressBar } from '../../ui/ProgressBar'
import { daysInMonth, makeDate, monthName, parseDate, todayStr } from '../../lib/dates'
import { monthProgress } from '../../lib/calc'
import { buildMonthGrid, parseMonthParam, type DayCell } from './grid'
import type { Intensity, SessionStatus } from '../../data/types'

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

/** Marca de estado; ◐ es un círculo medio relleno dibujado para igualar el tamaño de ✓ y ✕. */
export function Mark({ status }: { status: SessionStatus }) {
  if (status === 'partial') {
    return (
      <svg
        viewBox="0 0 12 12"
        className="inline-block h-[11px] w-[11px] align-[-1px]"
        role="img"
        aria-label="a medias"
      >
        <circle cx="6" cy="6" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M6 1.25a4.75 4.75 0 0 1 0 9.5z" fill="currentColor" />
      </svg>
    )
  }
  return <span className="text-[11px]">{status === 'done' ? '✓' : '✕'}</span>
}

const cellStyle: Record<Intensity | 'rest', string> = {
  heavy: 'bg-accent text-accent-fg border-accent',
  moderate: 'bg-moderate text-fg border-moderate',
  light: 'bg-transparent text-fg border-line',
  rest: 'bg-transparent text-muted border-line/60',
}

function Cell({ cell, onOpen }: { cell: DayCell; onOpen: (d: string) => void }) {
  const style = cellStyle[cell.intensity ?? 'rest']
  const ring = cell.isToday ? 'ring-2 ring-fg border-fg' : ''
  return (
    <button
      type="button"
      onClick={() => onOpen(cell.date)}
      aria-label={`${cell.date}${cell.nameLines.length ? ' ' + cell.nameLines.join(' ') : ' descanso'}`}
      aria-current={cell.isToday ? 'date' : undefined}
      className={`flex h-[58px] min-w-0 flex-col items-start rounded-lg border px-[3px] py-1 text-left leading-tight ${style} ${ring} ${cell.isBeforeStart ? 'opacity-50' : ''}`}
    >
      <span className="flex w-full items-center gap-0.5 text-[13px] font-semibold">
        {cell.day}
        {cell.status && <Mark status={cell.status} />}
      </span>
      <span className="mt-0.5 w-full overflow-hidden text-[9px] font-medium opacity-80">
        {cell.nameLines.length ? (
          cell.nameLines.map((l, i) => (
            <span key={i} className="block overflow-hidden text-clip whitespace-nowrap">
              {l}
            </span>
          ))
        ) : (
          <span className="block">—</span>
        )}
      </span>
    </button>
  )
}

export function CalendarPage() {
  const navigate = useNavigate()
  const today = todayStr()
  const t = parseDate(today)
  // El mes va en la URL (?m=2026-11) para que "atrás" desde un día lo conserve.
  const [params, setParams] = useSearchParams()
  const ym = parseMonthParam(params.get('m')) ?? { year: t.year, month: t.month }
  const { year, month } = ym
  const setYm = (next: { year: number; month: number }) => {
    const isNow = next.year === t.year && next.month === t.month
    setParams(isNow ? {} : { m: makeDate(next.year, next.month, 1).slice(0, 7) }, { replace: true })
  }

  const first = makeDate(year, month, 1)
  const last = makeDate(year, month, daysInMonth(year, month))

  const data = useLiveQuery(async () => {
    const [weeklySplit, plannedDays, trainingBlocks, dayTemplates, sessions, profile] = await Promise.all([
      db.weeklySplit.toArray(),
      db.plannedDays.toArray(),
      db.trainingBlocks.toArray(),
      db.dayTemplates.toArray(),
      db.workoutSessions.where('date').between(first, last, true, true).toArray(),
      db.profile.get('me'),
    ])
    return { year, month, weeklySplit, plannedDays, trainingBlocks, dayTemplates, sessions, startDate: profile?.startDate }
  }, [first, last])

  const view = useMemo(() => {
    if (!data) return null
    // Mientras llega el mes nuevo, useLiveQuery conserva el anterior: se sigue pintando ese entero.
    const { year, month } = data
    const plan = {
      weeklySplit: data.weeklySplit,
      plannedDays: data.plannedDays,
      trainingBlocks: data.trainingBlocks,
      dayTemplates: data.dayTemplates,
    }
    return {
      grid: buildMonthGrid(year, month, today, plan, data.dayTemplates, data.sessions, data.startDate),
      progress: monthProgress(year, month, today, plan, data.sessions, data.startDate),
    }
  }, [data, today])

  const shift = (delta: number) => {
    const idx = year * 12 + (month - 1) + delta
    setYm({ year: Math.floor(idx / 12), month: (idx % 12) + 1 })
  }
  const isCurrent = year === t.year && month === t.month

  if (!data || !view) return <Loading />

  if (data.dayTemplates.length === 0) {
    return (
      <Card className="mt-4 text-center">
        <h1 className="text-xl font-semibold">Aún no tienes rutina</h1>
        <p className="mt-2 text-sm text-muted">Crea tu rutina para ver aquí tu calendario de entrenos.</p>
        <Link
          to="/rutina"
          className="mt-4 inline-block rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-fg"
        >
          Crear mi rutina
        </Link>
      </Card>
    )
  }

  const { grid, progress } = view
  const navBtn =
    'flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-card text-lg'

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-muted">
              {monthName(data.year, data.month)}
            </div>
            <div className="mt-1 text-lg font-semibold whitespace-nowrap">
              {progress.trained} de {progress.daysInMonth} días entrenados
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-3xl font-bold leading-none">{progress.percent}%</div>
            <div className="mt-1 text-xs text-muted">cumplido a hoy</div>
          </div>
        </div>
        <ProgressBar className="mt-4" value={progress.percent} label="Cumplimiento del mes" />
      </Card>

      <div className="flex items-center justify-between gap-2">
        <button type="button" className={navBtn} onClick={() => shift(-1)} aria-label="Mes anterior">
          ‹
        </button>
        <button
          type="button"
          onClick={() => setYm({ year: t.year, month: t.month })}
          disabled={isCurrent}
          className="rounded-full border border-line min-h-11 px-4 text-sm text-muted disabled:opacity-40"
        >
          Volver a hoy
        </button>
        <button type="button" className={navBtn} onClick={() => shift(1)} aria-label="Mes siguiente">
          ›
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <Chip variant="heavy">Pesado</Chip>
        <Chip variant="moderate">Moderado</Chip>
        <Chip variant="light">Suave</Chip>
        <span className="flex items-center gap-1">
          · ✓ hecho · <Mark status="partial" /> a medias · ✕ no entrené
        </span>
      </div>

      <Card className="p-3">
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((w) => (
            <div key={w} className="pb-1 text-center text-xs font-semibold text-muted">
              {w}
            </div>
          ))}
          {grid.flat().map((cell, i) =>
            cell ? (
              <Cell key={cell.date} cell={cell} onOpen={(d) => navigate(`/dia/${d}`)} />
            ) : (
              <div key={`gap-${i}`} />
            ),
          )}
        </div>
      </Card>
    </div>
  )
}
