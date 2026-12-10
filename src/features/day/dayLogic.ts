import type { TemplateExercise } from '../../data/types'

/** "62,5" (coma decimal, sin ceros sobrantes). */
export function fmtNum(n: number): string {
  return String(Math.round(n * 100) / 100).replace('.', ',')
}

/** Parsea "62,5" o "62.5"; undefined si vacío o inválido. */
export function parseNum(s: string): number | undefined {
  const n = Number(s.trim().replace(',', '.'))
  return s.trim() === '' || !Number.isFinite(n) || n < 0 ? undefined : n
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

/** Objetivo "4 × 60 kg · 6" o "4 × peso por definir · 6". */
export function targetText(
  te: Pick<TemplateExercise, 'sets' | 'repsMin' | 'repsMax'>,
  weight: number | null,
  unit: 'reps' | 'seconds' = 'reps',
): string {
  if (unit === 'seconds') return `${te.sets} × ${repsLabel(te)} s`
  const w = weight === null ? 'peso por definir' : `${fmtNum(weight)} kg`
  return `${te.sets} × ${w} · ${repsLabel(te)}`
}
