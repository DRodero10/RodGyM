import { average, dayMonth, formatClock, nightName, sleepSummary, weekChunks, type NightSummary } from '../../health/history'
import { formatDuration } from '../../health/logic'
import { addDays, weekdayOf } from '../../lib/dates'
import { Card } from '../../ui/Card'
import { DataTable } from '../progress/DataTable'
import { BarChart, type Bar } from './BarChart'
import { HistoryScreen, Stat, type PeriodData } from './HistoryScreen'
import { clockOf, sleepPhases } from './sleepPhases'

/** Línea de referencia, en minutos. */
const REFERENCE = 8 * 60
const duration = (n: number | null) => (n === null ? '—' : formatDuration(n))
const hours = (start: number, end: number) => `${clockOf(start)}–${clockOf(end)}`

export function SleepHistoryPage() {
  return (
    <HistoryScreen title="Sueño" what="el sueño" kind="sleep">
      {(data) => <Sleep {...data} />}
    </HistoryScreen>
  )
}

function PhaseBar({ night }: { night: NightSummary }) {
  const present = sleepPhases.filter((p) => night.phases[p.phase] > 0)
  if (present.length === 0) return null
  return (
    <div
      role="img"
      aria-label={present.map((p) => `${p.label} ${formatDuration(night.phases[p.phase])}`).join(', ')}
      className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-sleep-soft/50"
    >
      {present.map((p) => (
        <span key={p.phase} className={p.color} style={{ flex: `${night.phases[p.phase]} 1 0` }} />
      ))}
    </div>
  )
}

function Sleep({ days }: PeriodData) {
  const summary = sleepSummary(days)
  const weekly = days.length > 31
  const max = Math.max(REFERENCE, ...days.map((d) => d.sleep?.minutes ?? 0))
  const step = max > 12 * 60 ? 4 * 60 : 2 * 60
  const ticks = Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
  // El eje rotula la noche por el día en que empieza, como la lista.
  const start = (date: string) => addDays(date, -1)

  const bars: Bar[] = weekly
    ? weekChunks(days).map((week, i, all) => {
        const mean = average(week.map((d) => d.sleep?.minutes ?? null))
        const last = week.at(-1)!.date
        return {
          key: last,
          value: mean,
          name: `noches del ${dayMonth(start(week[0]!.date))} al ${dayMonth(start(last))}`,
          text: mean === null ? 'Sin datos' : `${formatDuration(mean)} por noche`,
          axis: (all.length - 1 - i) % 4 === 0 ? dayMonth(start(last)) : undefined,
        }
      })
    : days.map((d, i) => ({
        key: d.date,
        value: d.sleep?.minutes ?? null,
        name: nightName(d.date),
        text: d.sleep ? formatDuration(d.sleep.minutes) : 'Sin datos',
        axis:
          days.length <= 7
            ? 'LMXJVSD'[weekdayOf(start(d.date)) - 1]
            : (days.length - 1 - i) % 7 === 0
              ? dayMonth(start(d.date))
              : undefined,
      }))

  const newestFirst = [...days].reverse()

  return (
    <>
      <Card>
        <h2 className="sr-only">Resumen</h2>
        <dl className="grid grid-cols-2 gap-2">
          <div className="col-span-2">
            <Stat
              label="Media por noche"
              value={duration(summary.average)}
              note={`${summary.withData} de ${days.length} noches con datos`}
            />
          </div>
          <Stat
            label="Noche más larga"
            value={duration(summary.longest?.minutes ?? null)}
            note={summary.longest ? nightName(summary.longest.date) : undefined}
          />
          <Stat
            label="Noche más corta"
            value={duration(summary.shortest?.minutes ?? null)}
            note={summary.shortest ? nightName(summary.shortest.date) : undefined}
          />
          <Stat label="Te acuestas (media)" value={summary.bedtime === null ? '—' : formatClock(summary.bedtime)} />
          <Stat label="Te levantas (media)" value={summary.wake === null ? '—' : formatClock(summary.wake)} />
        </dl>
        {summary.phases && (
          <>
            <h3 className="mt-3 text-xs text-muted">Fases, media por noche</h3>
            <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {sleepPhases.map((p) =>
                p.phase === 'deep' || p.phase === 'rem' || p.phase === 'light' ? (
                  <li key={p.phase} className="flex items-center gap-1.5">
                    <span aria-hidden className={`size-2.5 rounded-full ${p.color}`} />
                    {p.label} {formatDuration(summary.phases![p.phase])}
                  </li>
                ) : null,
              )}
            </ul>
          </>
        )}
      </Card>

      <Card>
        <h2 className="text-lg">{weekly ? 'Media por noche, cada semana' : 'Horas por noche'}</h2>
        <div className="mt-2">
          <BarChart
            bars={bars}
            target={{ value: REFERENCE, text: 'Referencia: 8 h' }}
            ticks={ticks}
            formatTick={(v) => `${v / 60} h`}
            color="fill-sleep"
            label={weekly ? 'Media de horas de sueño por semana' : 'Horas de sueño por noche'}
          />
        </div>
        <DataTable
          caption="Sueño por noche"
          head={['Noche', 'Dormido', 'Horario']}
          rows={newestFirst.map((d) => [
            nightName(d.date).replace('Noche del ', ''),
            duration(d.sleep?.minutes ?? null),
            d.sleep ? hours(d.sleep.start, d.sleep.end) : '—',
          ])}
        />
      </Card>

      <Card>
        <h2 className="text-lg">Noches</h2>
        <ul className="mt-1 divide-y divide-line">
          {newestFirst.map((d) => (
            <li key={d.date} className="py-2.5 text-sm">
              <p>
                <span className="font-semibold">{nightName(d.date)}</span> · {duration(d.sleep?.minutes ?? null)}
                {d.sleep && <span className="text-muted"> · {hours(d.sleep.start, d.sleep.end)}</span>}
              </p>
              {d.sleep && <PhaseBar night={d.sleep} />}
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
