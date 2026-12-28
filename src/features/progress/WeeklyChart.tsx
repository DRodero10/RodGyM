import { useState } from 'react'
import type { WeekCount } from '../../lib/stats'
import { DataTable } from './DataTable'
import { fullDate, SERIES_MAIN, shortDate } from './format'
import { useWidth } from './useWidth'

const HEIGHT = 168
const TOP = 16
const BOTTOM = 22
const LEFT = 16

const daysText = (n: number) => (n === 1 ? '1 día' : `${n} días`)
const weekName = (w: WeekCount) => (w.current ? 'Semana en curso' : `Semana del ${shortDate(w.start)}`)

/** Barras de días entrenados por semana, con la línea del objetivo. */
export function WeeklyChart({ weeks, goal }: { weeks: WeekCount[]; goal: number }) {
  const [ref, width] = useWidth()
  const [picked, setPicked] = useState<string | null>(null)
  const sel = weeks.find((w) => w.start === picked) ?? weeks.at(-1)!

  const max = Math.max(goal, ...weeks.map((w) => w.days), 3)
  const right = goal > 0 ? 40 : 4
  const plot = HEIGHT - TOP - BOTTOM
  const base = TOP + plot
  const y = (v: number) => base - (v / max) * plot
  const slot = Math.max(0, width - LEFT - right) / weeks.length
  const bar = Math.max(2, Math.min(18, slot - 6))
  const ticks = Array.from({ length: max + 1 }, (_, i) => i).filter((i) => max <= 4 || i % 2 === 0)

  return (
    <div>
      <p className="text-sm" aria-live="polite">
        <span className="font-semibold">{daysText(sel.days)}</span>{' '}
        <span className="text-muted">· {weekName(sel)}</span>
      </p>
      <div ref={ref} className="mt-1" style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="group"
            aria-label={`Días entrenados por semana, últimas ${weeks.length} semanas${goal ? `. Objetivo: ${daysText(goal)} por semana` : ''}`}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={LEFT} x2={width - right} y1={y(t)} y2={y(t)} className="stroke-line" />
                <text x={0} y={y(t) + 3.5} className="fill-muted text-[10px]">
                  {t}
                </text>
              </g>
            ))}
            {weeks.map((w, i) => {
              const x = LEFT + i * slot + (slot - bar) / 2
              const h = base - y(w.days)
              const r = Math.min(4, bar / 2, h)
              const d = `M${x} ${base}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`
              // Fechas alternas ancladas en la semana actual, que se rotula "Hoy".
              const label = w.current ? 'Hoy' : (weeks.length - 1 - i) % 3 === 0 ? shortDate(w.start) : null
              return (
                <g key={w.start}>
                  {w.days > 0 && (
                    <path
                      d={d}
                      fill={SERIES_MAIN}
                      fillOpacity={w.current ? 0.35 : 1}
                      stroke={w.current ? SERIES_MAIN : 'none'}
                      strokeWidth={1.5}
                    />
                  )}
                  {w.start === sel.start && <rect x={x} y={base + 2} width={bar} height={2} rx={1} className="fill-fg" />}
                  {label && (
                    <text
                      x={x + bar / 2}
                      y={HEIGHT - 4}
                      textAnchor="middle"
                      className={`text-[10px] ${w.current ? 'fill-fg font-semibold' : 'fill-muted'}`}
                    >
                      {label}
                    </text>
                  )}
                </g>
              )
            })}
            {goal > 0 && (
              <g>
                <line
                  x1={LEFT}
                  x2={width - right}
                  y1={y(goal)}
                  y2={y(goal)}
                  className="stroke-muted"
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />
                <text x={width} y={y(goal) + 3.5} textAnchor="end" className="fill-muted text-[10px] font-semibold">
                  Meta {goal}
                </text>
              </g>
            )}
            {weeks.map((w, i) => (
              <rect
                key={w.start}
                x={LEFT + i * slot}
                y={0}
                width={slot}
                height={HEIGHT}
                fill="transparent"
                role="button"
                tabIndex={0}
                aria-label={`${weekName(w)}: ${daysText(w.days)}`}
                onPointerEnter={() => setPicked(w.start)}
                onClick={() => setPicked(w.start)}
                onFocus={() => setPicked(w.start)}
              />
            ))}
          </svg>
        )}
      </div>
      <DataTable
        caption="Días entrenados por semana"
        head={['Semana del', 'Días']}
        rows={[...weeks].reverse().map((w) => [`${fullDate(w.start)}${w.current ? ' (en curso)' : ''}`, String(w.days)])}
      />
    </div>
  )
}
