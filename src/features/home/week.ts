import type { DateStr, DayTemplate, WorkoutSession } from '../../data/types'
import { addDays, parseDate } from '../../lib/dates'
import type { PlanData } from '../../lib/plan'
import { weekStart } from '../../lib/stats'
import { buildMonthGrid, type DayCell } from '../calendar/grid'

/** Los 7 días (lunes a domingo) de la semana de `today`, con las mismas reglas que el calendario. */
export function buildWeek(
  today: DateStr,
  plan: PlanData,
  templates: Pick<DayTemplate, 'id' | 'name'>[],
  sessions: Pick<WorkoutSession, 'date' | 'status'>[],
  startDate?: DateStr,
): DayCell[] {
  const monday = weekStart(today)
  const dates = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  // La semana puede caer en dos meses.
  const months = new Set(dates.map((d) => d.slice(0, 7)))
  const cells = [...months].flatMap((m) => {
    const { year, month } = parseDate(`${m}-01`)
    return buildMonthGrid(year, month, today, plan, templates, sessions, startDate).flat()
  })
  return dates.map((d) => cells.find((c) => c?.date === d)!)
}

export function greeting(hour: number): string {
  if (hour >= 6 && hour < 13) return 'Buenos días'
  if (hour >= 13 && hour < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

/** Series hechas y previstas: cada ejercicio cuenta como mucho sus series objetivo. */
export function setProgress(
  exercises: { exerciseId: string; sets: number }[],
  logs: { exerciseId: string; setNumber: number }[],
): { done: number; total: number } {
  let done = 0
  let total = 0
  for (const e of exercises) {
    total += e.sets
    done += Math.min(e.sets, new Set(logs.filter((l) => l.exerciseId === e.exerciseId).map((l) => l.setNumber)).size)
  }
  return { done, total }
}
