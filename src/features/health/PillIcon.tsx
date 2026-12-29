import type { PillColor, PillShape } from '../../data/types'
import { PILL_COLORS, PILL_NEUTRAL } from './pillColors'

export function PillIcon({ shape, color, className = 'size-12' }: { shape: PillShape; color: PillColor; className?: string }) {
  const c = PILL_COLORS[color] ?? PILL_COLORS.blue
  const { shine, body, outline } = PILL_NEUTRAL
  const line = { stroke: outline, strokeWidth: 1, strokeOpacity: 0.7 }
  const glint = { stroke: shine, strokeLinecap: 'round' as const, fill: 'none', opacity: 0.75 }
  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 ${className}`} aria-hidden>
      {shape === 'capsule' && (
        <g transform="rotate(-42 24 24)">
          <path d="M24 15H13a9 9 0 0 0 0 18h11z" fill={c.main} />
          <path d="M24 15h11a9 9 0 0 1 0 18H24z" fill={body} />
          <path d="M24 28h19.200A9 9 0 0 1 35 33H13a9 9 0 0 1-8.200-5H24z" fill={c.dark} opacity={0.22} />
          <rect x="4" y="15" width="40" height="18" rx="9" fill="none" {...line} />
          <path d="M11 20h10" {...glint} strokeWidth={3} />
          <path d="M28 20h8" {...glint} strokeWidth={3} />
        </g>
      )}
      {shape === 'round' && (
        <g>
          <circle cx="24" cy="25" r="18" fill={c.dark} />
          <circle cx="24" cy="23" r="18" fill={c.main} {...line} />
          <circle cx="24" cy="23" r="13.500" fill={c.light} opacity={0.3} />
          <path d="M13 31 35 15" stroke={c.dark} strokeWidth={2.5} strokeLinecap="round" />
          <path d="M11.500 20a13 13 0 0 1 9-9.500" {...glint} strokeWidth={3} />
        </g>
      )}
      {shape === 'oval' && (
        <g transform="rotate(-30 24 24)">
          <rect x="4" y="15" width="40" height="21" rx="10.500" fill={c.dark} />
          <rect x="4" y="12.500" width="40" height="21" rx="10.500" fill={c.main} {...line} />
          <path d="M24 16v14" stroke={c.dark} strokeWidth={2.5} strokeLinecap="round" />
          <path d="M10.500 20q2-3.500 8-3.500" {...glint} strokeWidth={3} />
        </g>
      )}
      {shape === 'drops' && (
        <g>
          <rect x="11" y="4" width="10" height="9" rx="4" fill={c.dark} />
          <rect x="12.500" y="11" width="7" height="6" fill={body} {...line} />
          <rect x="6" y="16" width="20" height="28" rx="6" fill={c.main} {...line} />
          <rect x="6" y="25" width="20" height="11" fill={body} opacity={0.9} />
          <path d="M11 20v3M11 38v2" {...glint} strokeWidth={3} />
          <path d="M37 17s-7 8.500-7 13.500a7 7 0 0 0 14 0c0-5-7-13.500-7-13.500z" fill={c.main} {...line} />
          <path d="M33.500 31a3.500 3.500 0 0 0 2.500 3.500" {...glint} strokeWidth={2.5} />
        </g>
      )}
      {shape === 'sachet' && (
        <g transform="rotate(-8 24 24)">
          <path d="M10 6l3.500 2.500L17 6l3.500 2.500L24 6l3.500 2.500L31 6l3.500 2.500L38 6v36l-3.500-2.500L31 42l-3.500-2.500L24 42l-3.500-2.500L17 42l-3.500-2.500L10 42z" fill={c.main} {...line} />
          <path d="M10 13h28M10 35h28" stroke={c.dark} strokeWidth={1.5} />
          <rect x="15" y="18" width="18" height="12" rx="3" fill={body} />
          <path d="M19 22.500h10M19 26h6" stroke={c.dark} strokeWidth={2} strokeLinecap="round" />
          <path d="M14 15.500v4" {...glint} strokeWidth={2.5} />
        </g>
      )}
    </svg>
  )
}
