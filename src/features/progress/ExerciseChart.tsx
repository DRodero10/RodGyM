import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { diffDays } from '../../lib/dates'
import { mainValue, niceTicks, type ExercisePoint, type ExerciseProgress } from '../../lib/stats'
import { DataTable } from './DataTable'
import { fullDate, num, SERIES_1RM, SERIES_MAIN, shortDate, unitOf, withUnit } from './format'
import { useWidth } from './useWidth'

const HEIGHT = 200
const TOP = 10
const BOTTOM = 22
const LEFT = 32
const RIGHT = 8

const mainLabel = { weight: 'Peso máximo', reps: 'Máx. repeticiones', seconds: 'Mayor tiempo' } as const

interface Series {
  label: string
  color: string
  value: (p: ExercisePoint) => number
}

/** Línea por día: peso máximo y 1RM estimado (o repeticiones / tiempo). Se monta con key por ejercicio. */
export function ExerciseChart({ exercise }: { exercise: ExerciseProgress }) {
  const { points, metric, name } = exercise
  const [ref, width] = useWidth()
  const [picked, setPicked] = useState<number | null>(null)
  const index = Math.min(picked ?? points.length - 1, points.length - 1)
  const sel = points[index]!

  const series: Series[] = [{ label: mainLabel[metric], color: SERIES_MAIN, value: (p) => mainValue(metric, p) }]
  if (metric === 'weight') series.push({ label: '1RM estimado', color: SERIES_1RM, value: (p) => p.best1RM })

  const values = points.flatMap((p) => series.map((s) => s.value(p)))
  const ticks = niceTicks(Math.min(...values), Math.max(...values))
  const lo = ticks[0]!
  const hi = ticks.at(-1)!
  const plotW = Math.max(0, width - LEFT - RIGHT - 8)
  const plotH = HEIGHT - TOP - BOTTOM
  const first = points[0]!.date
  const last = points.at(-1)!.date
  const span = diffDays(first, last)
  const x = (p: ExercisePoint) => LEFT + 4 + (span ? (diffDays(first, p.date) / span) * plotW : plotW / 2)
  const y = (v: number) => TOP + plotH - ((v - lo) / (hi - lo)) * plotH
  // Con muchos días los puntos se amontonan: solo el primero, el último y el elegido.
  const showDot = (i: number) => points.length <= 24 || i === 0 || i === points.length - 1 || i === index

  const pickAt = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left
    let best = 0
    points.forEach((p, i) => {
      if (Math.abs(x(p) - px) < Math.abs(x(points[best]!) - px)) best = i
    })
    setPicked(best)
  }
  const onKey = (e: KeyboardEvent) => {
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: points.length - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    setPicked(Math.max(0, Math.min(points.length - 1, next)))
  }

  const summary = `${name}: ${series
    .map((s) => `${s.label} de ${withUnit(s.value(points[0]!), metric)} el ${fullDate(first)} a ${withUnit(s.value(points.at(-1)!), metric)} el ${fullDate(last)}`)
    .join('; ')}. Flechas izquierda y derecha para recorrer los días.`

  return (
    <div>
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {series.map((s) => (
            <li key={s.label} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <p className="num mt-2 text-sm" aria-live="polite">
        <span className="text-muted">{fullDate(sel.date)}</span>
        {series.map((s) => (
          <span key={s.label} className="ml-3 whitespace-nowrap">
            <span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
            <span className="sr-only">{s.label}: </span>
            <span className="font-semibold">{withUnit(s.value(sel), metric)}</span>
          </span>
        ))}
      </p>
      <div ref={ref} className="mt-1" style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={summary}
            tabIndex={0}
            className="touch-pan-y select-none"
            onPointerDown={pickAt}
            onPointerMove={pickAt}
            onKeyDown={onKey}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={LEFT} x2={width - RIGHT} y1={y(t)} y2={y(t)} className="stroke-line" />
                <text x={0} y={y(t) + 3.5} className="fill-muted text-[10px]">
                  {num(t)}
                </text>
              </g>
            ))}
            <text x={x(points[0]!)} y={HEIGHT - 4} textAnchor={span ? 'start' : 'middle'} className="fill-muted text-[10px]">
              {shortDate(first)}
            </text>
            {span > 0 && (
              <text x={width - RIGHT} y={HEIGHT - 4} textAnchor="end" className="fill-muted text-[10px]">
                {shortDate(last)}
              </text>
            )}
            <line x1={x(sel)} x2={x(sel)} y1={TOP} y2={TOP + plotH} className="stroke-muted" strokeOpacity={0.6} />
            {series.map((s) => (
              <g key={s.label}>
                <polyline
                  points={points.map((p) => `${x(p)},${y(s.value(p))}`).join(' ')}
                  fill="none"
                  style={{ stroke: s.color }}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {points.map(
                  (p, i) =>
                    showDot(i) && (
                      <circle
                        key={p.date}
                        cx={x(p)}
                        cy={y(s.value(p))}
                        r={i === index ? 5 : 4}
                        style={{ fill: s.color }}
                        className="stroke-card"
                        strokeWidth={2}
                      />
                    ),
                )}
              </g>
            ))}
          </svg>
        )}
      </div>
      <DataTable
        caption={`Progreso de ${name}`}
        head={['Fecha', ...series.map((s) => `${s.label} (${unitOf[metric]})`)]}
        rows={[...points].reverse().map((p) => [fullDate(p.date), ...series.map((s) => num(s.value(p)))])}
      />
    </div>
  )
}
