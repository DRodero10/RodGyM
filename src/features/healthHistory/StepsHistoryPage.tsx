import { useState } from 'react'
import { stepGoal } from '../../health/healthData'
import { average, currentStreak, dayMonth, dayName, stepsSummary, weekChunks } from '../../health/history'
import { formatSteps } from '../../health/logic'
import { weekdayOf } from '../../lib/dates'
import { Card } from '../../ui/Card'
import { DataTable } from '../progress/DataTable'
import { BarChart, type Bar } from './BarChart'
import { HistoryScreen, Stat, type PeriodData } from './HistoryScreen'

const steps = (n: number | null) => (n === null ? '—' : `${formatSteps(n)} pasos`)

/** Tres o cuatro marcas redondas hasta cubrir el máximo. */
function stepTicks(max: number): number[] {
  const step = [1000, 2000, 2500, 5000, 10_000, 20_000, 25_000, 50_000].find((s) => max / s <= 4) ?? 100_000
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
}

export function StepsHistoryPage() {
  return (
    <HistoryScreen title="Pasos" what="los pasos" kind="steps">
      {(data) => <Steps {...data} />}
    </HistoryScreen>
  )
}

function Steps({ days, history, today }: PeriodData) {
  const [goal] = useState(stepGoal)
  const summary = stepsSummary(days, goal)
  const streak = currentStreak(history, goal, today)
  const weekly = days.length > 31
  const max = Math.max(goal, ...days.map((d) => d.steps ?? 0))

  const bars: Bar[] = weekly
    ? weekChunks(days).map((week, i, all) => {
        const mean = average(week.map((d) => d.steps))
        const last = week.at(-1)!.date
        return {
          key: last,
          value: mean,
          name: `semana del ${dayMonth(week[0]!.date)} al ${dayMonth(last)}`,
          text: mean === null ? 'Sin datos' : `${formatSteps(mean)} pasos al día`,
          axis: (all.length - 1 - i) % 4 === 0 ? dayMonth(last) : undefined,
        }
      })
    : days.map((d, i) => ({
        key: d.date,
        value: d.steps,
        name: dayName(d.date),
        text: d.steps === null ? 'Sin datos' : steps(d.steps),
        axis:
          days.length <= 7
            ? 'LMXJVSD'[weekdayOf(d.date) - 1]
            : (days.length - 1 - i) % 7 === 0
              ? dayMonth(d.date)
              : undefined,
      }))

  const newestFirst = [...days].reverse()

  return (
    <>
      <Card>
        <h2 className="sr-only">Resumen</h2>
        <dl className="grid grid-cols-2 gap-2">
          <Stat label="Media diaria" value={summary.average === null ? '—' : formatSteps(summary.average)} />
          <Stat label="Total" value={summary.withData ? formatSteps(summary.total) : '—'} />
          <Stat
            label="Mejor día"
            value={summary.best ? formatSteps(summary.best.steps) : '—'}
            note={summary.best ? dayName(summary.best.date) : undefined}
          />
          <Stat label="Objetivo cumplido" value={`${summary.reached} de ${summary.withData}`} note="días con datos" />
          <div className="col-span-2">
            <Stat label="Racha actual con objetivo" value={streak === 1 ? '1 día' : `${streak} días`} />
          </div>
        </dl>
      </Card>

      <Card>
        <h2 className="text-lg">{weekly ? 'Media diaria por semana' : 'Pasos por día'}</h2>
        <div className="mt-2">
          <BarChart
            bars={bars}
            target={{ value: goal, text: `Objetivo: ${formatSteps(goal)} pasos al día` }}
            ticks={stepTicks(max)}
            formatTick={(v) => (v === 0 ? '0' : `${(v / 1000).toLocaleString('es-ES')}k`)}
            color="fill-accent"
            label={weekly ? 'Media diaria de pasos por semana' : 'Pasos por día'}
          />
        </div>
        <DataTable
          caption="Pasos por día"
          head={['Día', 'Pasos', 'Objetivo']}
          rows={newestFirst.map((d) => [
            dayName(d.date),
            d.steps === null ? '—' : formatSteps(d.steps),
            d.steps === null ? '—' : d.steps >= goal ? 'Sí' : 'No',
          ])}
        />
      </Card>

      <Card>
        <h2 className="text-lg">Días</h2>
        <ul className="mt-1 divide-y divide-line">
          {newestFirst.map((d) => {
            const reached = d.steps !== null && d.steps >= goal
            return (
              <li key={d.date} className="py-2.5">
                <p className="flex items-baseline justify-between gap-2 text-sm">
                  <span>
                    <span className="font-semibold">{d.date === today ? 'Hoy' : dayName(d.date)}</span> · {steps(d.steps)}
                  </span>
                  {reached && (
                    <span className="font-bold text-accent" role="img" aria-label="Objetivo cumplido">
                      ✓
                    </span>
                  )}
                </p>
                <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-track/60">
                  <div
                    className={`h-full rounded-full ${reached ? 'bg-accent' : 'bg-accent/45'}`}
                    style={{ width: `${((d.steps ?? 0) / max) * 100}%` }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      </Card>
    </>
  )
}
