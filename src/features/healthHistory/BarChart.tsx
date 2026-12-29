import { useState } from 'react'
import { useWidth } from '../progress/useWidth'

const HEIGHT = 176
const TOP = 16
const BOTTOM = 22
const LEFT = 30

export interface Bar {
  key: string
  /** `null`: sin datos (queda un hueco). */
  value: number | null
  /** Texto del día o la semana, y de su valor. */
  name: string
  text: string
  /** Rótulo del eje, si le toca. */
  axis?: string
}

/** Barras con línea de referencia; al tocar una se lee su valor encima. */
export function BarChart({
  bars,
  target,
  ticks,
  formatTick,
  color,
  label,
}: {
  bars: Bar[]
  target: { value: number; text: string }
  ticks: number[]
  formatTick: (v: number) => string
  /** Clase `fill-*` de las barras; las que no llegan a la referencia se atenúan. */
  color: string
  label: string
}) {
  const [ref, width] = useWidth()
  const [picked, setPicked] = useState<string | null>(null)
  const sel = bars.find((b) => b.key === picked) ?? [...bars].reverse().find((b) => b.value !== null) ?? bars.at(-1)!

  const max = ticks.at(-1)!
  const plot = HEIGHT - TOP - BOTTOM
  const base = TOP + plot
  const y = (v: number) => base - (v / max) * plot
  const slot = Math.max(0, width - LEFT) / bars.length
  const bar = Math.max(2, Math.min(22, slot * 0.7))

  return (
    <div>
      <p className="text-sm" aria-live="polite">
        <span className="font-semibold">{sel.text}</span> <span className="text-muted">· {sel.name}</span>
      </p>
      <div ref={ref} className="mt-1" style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg width={width} height={HEIGHT} role="group" aria-label={`${label}. ${target.text}`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={LEFT} x2={width} y1={y(t)} y2={y(t)} className="stroke-line" />
                <text x={0} y={y(t) + 3.5} className="fill-muted text-[10px]">
                  {formatTick(t)}
                </text>
              </g>
            ))}
            {bars.map((b, i) => {
              // Una fecha en la última barra se anclaría fuera del dibujo: va pegada a la derecha.
              const atEdge = i === bars.length - 1 && (b.axis?.length ?? 0) > 1
              const x = LEFT + i * slot + (slot - bar) / 2
              const h = b.value === null ? 0 : base - y(b.value)
              const r = Math.min(4, bar / 2, h)
              return (
                <g key={b.key}>
                  {h > 0 && (
                    <path
                      d={`M${x} ${base}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`}
                      className={color}
                      fillOpacity={b.value! >= target.value ? 1 : 0.5}
                    />
                  )}
                  {b.key === sel.key && <rect x={x} y={base + 2} width={bar} height={2} rx={1} className="fill-fg" />}
                  {b.axis && (
                    <text
                      x={atEdge ? width : x + bar / 2}
                      y={HEIGHT - 4}
                      textAnchor={atEdge ? 'end' : 'middle'}
                      className="fill-muted text-[10px]"
                    >
                      {b.axis}
                    </text>
                  )}
                </g>
              )
            })}
            <line x1={LEFT} x2={width} y1={y(target.value)} y2={y(target.value)} className="stroke-muted" strokeWidth={1.5} strokeDasharray="6 4" />
            {bars.map((b, i) => (
              <rect
                key={b.key}
                x={LEFT + i * slot}
                y={0}
                width={slot}
                height={HEIGHT}
                fill="transparent"
                role="button"
                tabIndex={0}
                aria-label={`${b.name}: ${b.text}`}
                onPointerEnter={() => setPicked(b.key)}
                onClick={() => setPicked(b.key)}
                onFocus={() => setPicked(b.key)}
              />
            ))}
          </svg>
        )}
      </div>
      <p className="mt-1 flex items-center gap-2 text-xs text-muted">
        <span aria-hidden className="w-5 border-t-2 border-dashed border-muted" />
        {target.text}
      </p>
    </div>
  )
}
