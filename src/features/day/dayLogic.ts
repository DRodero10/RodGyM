import type { TemplateExercise } from '../../data/types'

/** "62,5" (coma decimal, sin ceros sobrantes). */
export function fmtNum(n: number): string {
  return String(Math.round(n * 100) / 100).replace('.', ',')
}

/** Parsea "62,5" o "62.5"; undefined si vacío o inválido. */
export function parseNum(s: string): number | undefined {
  const t = s.trim().replace(',', '.')
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : undefined
}

/** Repeticiones o segundos: entero ≥ 1; undefined si no lo es. */
export function parseReps(s: string): number | undefined {
  const t = s.trim()
  return /^\d+$/.test(t) && Number(t) >= 1 ? Number(t) : undefined
}

/**
 * Repeticiones (o segundos) con las que sale una serie sin guardar ni borrador.
 * Por repeticiones manda el ajuste; por tiempo, el objetivo de la rutina y, si no hay, la última vez.
 */
export function initialReps(
  unit: 'reps' | 'seconds',
  te: Pick<TemplateExercise, 'repsMin' | 'repsMax'>,
  defaultReps: number,
  lastReps: number | undefined,
): number | undefined {
  if (unit !== 'seconds') return defaultReps
  return te.repsMax || te.repsMin || lastReps
}

/** Botones − / +: ±1 repetición (1–100) o ±5 segundos (mínimo 5). */
export function stepReps(current: number | undefined, direction: -1 | 1, unit: 'reps' | 'seconds'): number {
  const seconds = unit === 'seconds'
  const min = seconds ? 5 : 1
  const max = seconds ? Infinity : 100
  const next = Math.min(max, Math.max(min, (current ?? 0) + direction * (seconds ? 5 : 1)))
  // Con un valor escrito a mano fuera de los límites, el botón nunca mueve en sentido contrario.
  if (current === undefined) return next
  return direction > 0 ? Math.max(current, next) : Math.min(current, next)
}

export function repsLabel(te: Pick<TemplateExercise, 'repsMin' | 'repsMax'>): string {
  return te.repsMin === te.repsMax ? String(te.repsMax) : `${te.repsMin}–${te.repsMax}`
}

/** "a 1–2 repeticiones del fallo" / "a 2 repeticiones del fallo"; '' si no hay RIR. */
export function rirText(tes: Pick<TemplateExercise, 'rirTarget'>[]): string {
  const rirs = tes.map((t) => t.rirTarget).filter((r): r is number => r !== undefined)
  if (rirs.length === 0) return ''
  const min = Math.min(...rirs)
  const max = Math.max(...rirs)
  if (min === max) return `a ${min} ${min === 1 ? 'repetición' : 'repeticiones'} del fallo`
  return `a ${min}–${max} repeticiones del fallo`
}

/** Objetivo "4 × 60 kg · 6" o "4 × — kg · 6". */
export function targetText(
  te: Pick<TemplateExercise, 'sets' | 'repsMin' | 'repsMax'>,
  weight: number | null,
  unit: 'reps' | 'seconds' = 'reps',
): string {
  if (unit === 'seconds') return `${te.sets} × ${repsLabel(te)} s`
  const w = weight === null ? '— kg' : `${fmtNum(weight)} kg`
  return `${te.sets} × ${w} · ${repsLabel(te)}`
}
