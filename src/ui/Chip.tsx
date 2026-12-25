import type { HTMLAttributes } from 'react'
import type { Intensity } from '../data/types'

const variants: Record<Intensity, string> = {
  heavy: 'bg-accent text-accent-fg border-accent',
  moderate: 'bg-moderate text-fg border-moderate',
  light: 'bg-transparent text-fg border-line',
}

export const intensityLabel: Record<Intensity, string> = {
  heavy: 'Pesado',
  moderate: 'Moderado',
  light: 'Suave',
}

interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  variant: Intensity
}

export function Chip({ variant, className = '', ...props }: ChipProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors duration-300 ${variants[variant]} ${className}`}
      {...props}
    />
  )
}
