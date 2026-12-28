import type { RodGymDB } from './db'

/**
 * Limpia las excepciones que apuntan a plantillas borradas: les quita el `dayTemplateId`
 * y, si quedan vacías, las borra. Puede llamarse dentro de una transacción que incluya
 * `dayTemplates` y `plannedDays`.
 */
export async function pruneDanglingExceptions(db: RodGymDB): Promise<void> {
  const ids = new Set((await db.dayTemplates.toArray()).map((t) => t.id))
  for (const p of await db.plannedDays.toArray()) {
    if (!p.dayTemplateId || ids.has(p.dayTemplateId)) continue
    const { dayTemplateId: _gone, postponed: _was, ...rest } = p
    if (rest.intensity === undefined && !rest.note) await db.plannedDays.delete(p.date)
    else await db.plannedDays.put(rest)
  }
}
