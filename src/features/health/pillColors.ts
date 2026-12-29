/** Únicos colores fijos de la app fuera del tema: los de los dibujos de las pastillas y del aparato. */
import type { PillColor, PillShape } from '../../data/types'

export const PILL_COLORS: Record<PillColor, { label: string; main: string; dark: string; light: string }> = {
  blue: { label: 'Azul', main: '#4a90e2', dark: '#2c64ab', light: '#9cc6f5' },
  green: { label: 'Verde', main: '#43b581', dark: '#2a7f59', light: '#9be0bf' },
  yellow: { label: 'Amarillo', main: '#f2c230', dark: '#b98d0c', light: '#fbe292' },
  orange: { label: 'Naranja', main: '#f28c38', dark: '#b96015', light: '#fac290' },
  red: { label: 'Rojo', main: '#e25555', dark: '#a53131', light: '#f4a3a3' },
  pink: { label: 'Rosa', main: '#ee7fb0', dark: '#b64c7c', light: '#f8bdd6' },
  purple: { label: 'Morado', main: '#9a6fd8', dark: '#6a43a6', light: '#c9adf0' },
  white: { label: 'Blanco', main: '#e9ecef', dark: '#a9b1ba', light: '#ffffff' },
}

/** Brillo, segunda mitad de la cápsula y contorno (para que se vea en claro y en oscuro). */
export const PILL_NEUTRAL = { shine: '#ffffff', body: '#f1f3f5', outline: '#8d96a0' }

export const PILL_SHAPES: Record<Exclude<PillShape, DentalShape>, string> = {
  capsule: 'Cápsula',
  round: 'Comprimido',
  oval: 'Oval',
  drops: 'Gotas',
  sachet: 'Sobre',
}

export type DentalShape = 'aligner' | 'retainer'
export const DENTAL_SHAPES: Record<DentalShape, string> = { aligner: 'Férula', retainer: 'Retenedor' }
