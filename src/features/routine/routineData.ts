import { newId, type RodGymDB } from '../../data/db'
import { exerciseSlug } from '../../data/catalog'
import type {
  BlockWeek,
  DayTemplate,
  Exercise,
  Intensity,
  TemplateExercise,
  TrainingBlock,
  Weekday,
} from '../../data/types'
import { addDays, todayStr } from '../../lib/dates'
import { buildBlockWeeks } from '../../data/seed'
import { ensureStartDate } from '../../data/profile'

export const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7]
export const WEEKDAY_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

/** Mueve el elemento `index` una posición (dir -1 arriba, +1 abajo). Devuelve una copia. */
export function moveItem<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const to = index + dir
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list.slice()
  const copy = list.slice()
  const [item] = copy.splice(index, 1)
  copy.splice(to, 0, item!)
  return copy
}

const ORDER: Intensity[] = ['heavy', 'moderate', 'light']
/** Rota heavy -> moderate -> light -> heavy. */
export function nextIntensity(i: Intensity | undefined): Intensity {
  return ORDER[(ORDER.indexOf(i ?? 'moderate') + 1) % ORDER.length]!
}

/** Agrupa por grupo muscular manteniendo el orden de primera aparición. */
export function groupByMuscle<T extends { muscleGroup: string }>(items: T[]): [string, T[]][] {
  const map = new Map<string, T[]>()
  for (const it of items) {
    const arr = map.get(it.muscleGroup)
    if (arr) arr.push(it)
    else map.set(it.muscleGroup, [it])
  }
  return [...map.entries()]
}

export async function createDayTemplate(db: RodGymDB, name: string): Promise<DayTemplate> {
  const all = await db.dayTemplates.toArray()
  const order = all.reduce((m, t) => Math.max(m, t.order ?? -1), -1) + 1
  const t: DayTemplate = { id: newId(), name: name.trim() || 'Nuevo día', hasCardio: false, order }
  await db.dayTemplates.add(t)
  await ensureStartDate(db, todayStr())
  return t
}

/** Ordena por `order` y luego por nombre. */
export function sortTemplates<T extends { order?: number; name: string }>(list: T[]): T[] {
  return list
    .slice()
    .sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || a.name.localeCompare(b.name, 'es'))
}

export async function listDayTemplates(db: RodGymDB): Promise<DayTemplate[]> {
  return sortTemplates(await db.dayTemplates.toArray())
}

/** Mueve un tipo de día arriba/abajo y renumera `order` 0..n. */
export async function moveDayTemplate(db: RodGymDB, id: string, dir: -1 | 1): Promise<void> {
  await db.transaction('rw', db.dayTemplates, async () => {
    const list = await listDayTemplates(db)
    const moved = moveItem(list, list.findIndex((t) => t.id === id), dir)
    await db.dayTemplates.bulkPut(moved.map((t, i) => ({ ...t, order: i })))
  })
}

export async function updateDayTemplate(
  db: RodGymDB,
  id: string,
  patch: Partial<Pick<DayTemplate, 'name' | 'hasCardio'>>,
): Promise<void> {
  await db.dayTemplates.update(id, patch)
}

/** Borra el tipo de día, sus ejercicios y lo quita del split (queda como descanso). */
export async function deleteDayTemplate(db: RodGymDB, id: string): Promise<void> {
  await db.transaction('rw', [db.dayTemplates, db.templateExercises, db.weeklySplit], async () => {
    await db.templateExercises.where('dayTemplateId').equals(id).delete()
    const entries = await db.weeklySplit.toArray()
    for (const e of entries) {
      if (e.dayTemplateId === id) await db.weeklySplit.put({ weekday: e.weekday, dayTemplateId: null })
    }
    await db.dayTemplates.delete(id)
  })
}

export async function listTemplateExercises(db: RodGymDB, dayTemplateId: string) {
  const rows = await db.templateExercises.where('dayTemplateId').equals(dayTemplateId).toArray()
  return rows.sort((a, b) => a.order - b.order)
}

export async function addTemplateExercise(
  db: RodGymDB,
  dayTemplateId: string,
  exerciseId: string,
): Promise<TemplateExercise> {
  const rows = await listTemplateExercises(db, dayTemplateId)
  const te: TemplateExercise = {
    id: newId(),
    dayTemplateId,
    exerciseId,
    order: rows.length,
    sets: 3,
    repsMin: 8,
    repsMax: 12,
    rirTarget: 2,
    restSeconds: 90,
  }
  await db.templateExercises.add(te)
  return te
}

async function renumber(db: RodGymDB, dayTemplateId: string, ordered: TemplateExercise[]) {
  await db.templateExercises.bulkPut(ordered.map((r, i) => ({ ...r, order: i })))
  void dayTemplateId
}

export async function removeTemplateExercise(db: RodGymDB, id: string): Promise<void> {
  const te = await db.templateExercises.get(id)
  if (!te) return
  await db.transaction('rw', db.templateExercises, async () => {
    await db.templateExercises.delete(id)
    await renumber(db, te.dayTemplateId, await listTemplateExercises(db, te.dayTemplateId))
  })
}

export async function moveTemplateExercise(db: RodGymDB, id: string, dir: -1 | 1): Promise<void> {
  const te = await db.templateExercises.get(id)
  if (!te) return
  await db.transaction('rw', db.templateExercises, async () => {
    const rows = await listTemplateExercises(db, te.dayTemplateId)
    const moved = moveItem(rows, rows.findIndex((r) => r.id === id), dir)
    await renumber(db, te.dayTemplateId, moved)
  })
}

export async function updateTemplateExercise(
  db: RodGymDB,
  id: string,
  patch: Partial<Pick<TemplateExercise, 'sets' | 'repsMin' | 'repsMax' | 'rirTarget' | 'restSeconds' | 'note'>>,
): Promise<void> {
  await db.templateExercises.update(id, patch)
}

/** Crea un ejercicio propio (isCustom). El id lleva sufijo para no chocar con el catálogo. */
export async function createCustomExercise(
  db: RodGymDB,
  data: { name: string; variant?: string; muscleGroup: string },
): Promise<Exercise> {
  const variant = data.variant?.trim() || undefined
  const ex: Exercise = {
    id: `custom-${exerciseSlug(data.name, variant)}-${newId().slice(0, 6)}`,
    name: data.name.trim(),
    ...(variant ? { variant } : {}),
    muscleGroup: data.muscleGroup,
    isCustom: true,
  }
  await db.exercises.add(ex)
  return ex
}

export async function setSplitDay(
  db: RodGymDB,
  weekday: Weekday,
  dayTemplateId: string | null,
): Promise<void> {
  await db.weeklySplit.put({ weekday, dayTemplateId })
}

/** Rota la intensidad de un día de una semana del bloque. */
export async function cycleBlockIntensity(
  db: RodGymDB,
  blockId: string,
  weekIndex: number,
  weekday: Weekday,
): Promise<void> {
  const block = await db.trainingBlocks.get(blockId)
  const week = block?.weeks[weekIndex]
  if (!block || !week) return
  week.intensityPattern = {
    ...week.intensityPattern,
    [weekday]: nextIntensity(week.intensityPattern[weekday]),
  }
  await db.trainingBlocks.put(block)
}

export async function setBlockWeekLabel(
  db: RodGymDB,
  blockId: string,
  weekIndex: number,
  label: string,
): Promise<void> {
  const block = await db.trainingBlocks.get(blockId)
  if (!block?.weeks[weekIndex]) return
  block.weeks[weekIndex] = { ...block.weeks[weekIndex]!, label }
  await db.trainingBlocks.put(block)
}

export async function createBlock(
  db: RodGymDB,
  startDate: string,
  weeks: BlockWeek[] = buildBlockWeeks(),
): Promise<TrainingBlock> {
  const n = (await db.trainingBlocks.count()) + 1
  const block: TrainingBlock = { id: newId(), name: `Bloque ${n}`, startDate, weeks }
  await db.trainingBlocks.add(block)
  return block
}

export async function deleteBlock(db: RodGymDB, id: string): Promise<void> {
  await db.trainingBlocks.delete(id)
}

/** Último día (inclusive) de un bloque. */
export const blockEndDate = (b: TrainingBlock): string => addDays(b.startDate, b.weeks.length * 7 - 1)
