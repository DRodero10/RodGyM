import type { KeyboardEvent } from 'react'
import { muscleLevel, type Muscle } from '../../lib/stats'
import { BACK, FRONT, HEAD, SILHOUETTE, VIEW_BOX, type BodyView } from './bodyPaths'

const lime = (percent: number) => `color-mix(in oklab, var(--color-accent) ${percent}%, var(--color-card))`

/** Relleno por nivel de intensidad (0 = sin entrenar). */
export const LEVEL_FILL = ['#2b342d', lime(28), lime(48), lime(72), 'var(--color-accent)'] as const

const BASE = '#1c241e'
const EDGE = '#3b473d'
const MIRROR = 'matrix(-1 0 0 1 200 0)'

const setsText = (n: number) => (n === 1 ? '1 serie' : `${n} series`)

interface Props {
  sets: Record<Muscle, number>
  max: number
  selected: Muscle | null
  onSelect: (muscle: Muscle) => void
}

function Figure({ view, sets, max, selected, onSelect }: Props & { view: BodyView }) {
  const sides = [undefined, MIRROR]
  const onKey = (muscle: Muscle) => (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    onSelect(muscle)
  }

  return (
    <figure className="min-w-0 flex-1">
      <svg viewBox={VIEW_BOX} className="block h-auto w-full" role="group" aria-label={`Cuerpo visto de ${view.name === 'Frente' ? 'frente' : 'espalda'}`}>
        {/* Primero el contorno y encima el relleno, para que no se marque el eje central. */}
        <g fill="none" stroke={EDGE} strokeWidth={2.5} strokeLinejoin="round" aria-hidden="true">
          <path d={HEAD} />
          {sides.map((t, i) => (
            <path key={i} d={SILHOUETTE} transform={t} />
          ))}
        </g>
        <g fill={BASE} aria-hidden="true">
          {sides.map((t, i) => (
            <path key={i} d={SILHOUETTE} transform={t} />
          ))}
          <path d={HEAD} />
          {sides.map((t, i) => (
            <g key={i} transform={t} fill="#232c25">
              {view.neutral.map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
          ))}
        </g>
        {view.muscles.map(([muscle, paths]) => (
          <g
            key={muscle}
            role="button"
            tabIndex={0}
            aria-label={`${muscle}: ${setsText(sets[muscle])}`}
            aria-pressed={selected === muscle}
            data-muscle={muscle}
            data-level={muscleLevel(sets[muscle], max)}
            onClick={() => onSelect(muscle)}
            onKeyDown={onKey(muscle)}
            className="cursor-pointer outline-none [&:focus-visible_path]:stroke-fg [&:focus-visible_path]:[stroke-width:2]"
          >
            {sides.map((t, i) => (
              <g key={i} transform={t}>
                {paths.map((d) => (
                  <path
                    key={d}
                    d={d}
                    strokeLinejoin="round"
                    className={`transition-[fill,stroke] duration-500 ${selected === muscle ? 'stroke-fg [stroke-width:2]' : 'stroke-transparent [stroke-width:1]'}`}
                    style={{ fill: LEVEL_FILL[muscleLevel(sets[muscle], max)] }}
                  />
                ))}
              </g>
            ))}
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 text-center text-xs text-muted">{view.name}</figcaption>
    </figure>
  )
}

/** Silueta de frente y de espalda con cada músculo coloreado según sus series. */
export function BodyMap(props: Props) {
  return (
    <div className="flex justify-center gap-2">
      <Figure view={FRONT} {...props} />
      <Figure view={BACK} {...props} />
    </div>
  )
}
