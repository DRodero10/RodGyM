import type { DateStr } from '../data/types'
import { addDays, weekdayOf } from './dates'
import { createResolver, type PlanData } from './plan'

export interface PostponePlan {
  /** Día al que pasa el entreno aplazado. */
  target: DateStr
  /** Excepciones a escribir: el día que se aplaza (queda libre) y los que se desplazan. */
  moves: { date: DateStr; dayTemplateId: string | null }[]
  /** Entreno que se cae de la semana por no haber descanso que lo absorba; null si ninguno. */
  lost: string | null
}

/**
 * "Aplazar al próximo día" (solo modo semanal).
 *
 * El entreno de `date` (hoy o pasado, sin sesión) pasa a hoy si `date` es pasado, o a mañana
 * si es hoy. Desde ahí cada entreno se corre un día hasta que un descanso absorbe el último.
 * No se sale de la semana (lunes a domingo) de `date`: si no hay descanso, el último se pierde.
 * Los días de `busy` (con algo registrado) no se tocan: se saltan.
 *
 * Devuelve null si no se puede: modo en orden, día futuro o anterior a `startDate`, descanso,
 * día con sesión, o sin ningún hueco en lo que queda de semana.
 */
export function planPostpone(
  date: DateStr,
  today: DateStr,
  plan: PlanData,
  busy: ReadonlySet<DateStr>,
  startDate?: DateStr,
): PostponePlan | null {
  if (plan.mode === 'sequence' || date > today || busy.has(date)) return null
  if (startDate && date < startDate) return null
  const resolve = createResolver(plan)
  let carry = resolve(date).dayTemplateId
  if (carry === null) return null

  const sunday = addDays(date, 7 - weekdayOf(date))
  const moves: PostponePlan['moves'] = [{ date, dayTemplateId: null }]
  let target: DateStr | undefined
  for (let d = date < today ? today : addDays(date, 1); d <= sunday; d = addDays(d, 1)) {
    if (busy.has(d)) continue
    target ??= d
    const current = resolve(d).dayTemplateId
    moves.push({ date: d, dayTemplateId: carry })
    carry = current
    if (carry === null) break
  }
  return target ? { target, moves, lost: carry } : null
}
