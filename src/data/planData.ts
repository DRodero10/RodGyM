import type { DateStr } from './types'
import type { RodGymDB } from './db'
import type { PlanData } from '../lib/plan'

/**
 * Lee lo necesario para resolver qué toca cada día según el modo del perfil.
 * Las sesiones (todas) solo se leen en el modo en orden, que es el único que las usa.
 */
export async function loadPlan(db: RodGymDB, today: DateStr) {
  const [weeklySplit, plannedDays, trainingBlocks, dayTemplates, profile] = await Promise.all([
    db.weeklySplit.toArray(),
    db.plannedDays.toArray(),
    db.trainingBlocks.toArray(),
    db.dayTemplates.toArray(),
    db.profile.get('me'),
  ])
  const mode = profile?.planMode ?? 'weekly'
  const plan = {
    weeklySplit,
    plannedDays,
    trainingBlocks,
    dayTemplates,
    mode,
    today,
    startDate: profile?.startDate,
    sessions: mode === 'sequence' ? await db.workoutSessions.toArray() : [],
  } satisfies PlanData
  return { plan, startDate: plan.startDate }
}
