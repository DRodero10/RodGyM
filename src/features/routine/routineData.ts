import { newId, type RodGymDB } from '../../data/db'
import { exerciseSlug } from '../../data/catalog'
import { pruneDanglingExceptions } from '../../data/plannedDays'
import type {
  BlockWeek,
  DayTemplate,
  Exercise,
  Intensity,
  PlanMode,
  TemplateExercise,
  TrainingBlock,
  Weekday,
} from '../../data/types'
import { addDays, todayStr } from '../../lib/dates'
import { sortTemplates } from '../../lib/plan'
import { buildBlockWeeks, nextBlockName } from '../../data/seed'
import { MAX_NAME, nameKey, uniqueName } from '../../data/routineFile'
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

/**
 * Intercambia el elemento `id` con el anterior (-1) o siguiente (+1) de su mismo grupo muscular,
 * que es lo que se ve en pantalla. Devuelve una copia.
 */
export function moveInGroup<T extends { id: string; muscleGroup: string }>(list: T[], id: string, dir: -1 | 1): T[] {
  const copy = list.slice()
  const from = copy.findIndex((x) => x.id === id)
  if (from < 0) return copy
  for (let to = from + dir; to >= 0 && to < copy.length; to += dir) {
    if (copy[to]!.muscleGroup !== copy[from]!.muscleGroup) continue
    ;[copy[from], copy[to]] = [copy[to]!, copy[from]!]
    break
  }
  return copy
}

export const DUPLICATE_DAY = 'Ya hay un día con ese nombre'

/** true si otro tipo de día (distinto de `exceptId`) ya usa el nombre. */
export function isDayNameTaken(list: DayTemplate[], name: string, exceptId?: string): boolean {
  const key = nameKey(name.slice(0, MAX_NAME))
  return list.some((t) => t.id !== exceptId && nameKey(t.name) === key)
}

export async function createDayTemplate(db: RodGymDB, name: string): Promise<DayTemplate> {
  const all = await db.dayTemplates.toArray()
  const order = all.reduce((m, t) => Math.max(m, t.order ?? -1), -1) + 1
  const wanted = name.trim().slice(0, MAX_NAME).trim()
  if (wanted && isDayNameTaken(all, wanted)) throw new Error(DUPLICATE_DAY)
  const final = wanted || uniqueName('Nuevo día', new Set(all.map((x) => nameKey(x.name))))
  const t: DayTemplate = { id: newId(), name: final, hasCardio: false, order }
  await db.dayTemplates.add(t)
  await ensureStartDate(db, todayStr())
  return t
}

export { sortTemplates }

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
  if (patch.name !== undefined && isDayNameTaken(await db.dayTemplates.toArray(), patch.name, id))
    throw new Error(DUPLICATE_DAY)
  await db.dayTemplates.update(id, patch)
}

/** Borra el tipo de día, sus ejercicios y lo quita del split (queda como descanso). */
export async function deleteDayTemplate(db: RodGymDB, id: string): Promise<void> {
  await db.transaction('rw', [db.dayTemplates, db.templateExercises, db.weeklySplit, db.plannedDays], async () => {
    await db.templateExercises.where('dayTemplateId').equals(id).delete()
    const entries = await db.weeklySplit.toArray()
    for (const e of entries) {
      if (e.dayTemplateId === id) await db.weeklySplit.put({ weekday: e.weekday, dayTemplateId: null })
    }
    await db.dayTemplates.delete(id)
    await pruneDanglingExceptions(db)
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
  await db.transaction('rw', [db.templateExercises, db.exercises], async () => {
    const rows = await listTemplateExercises(db, te.dayTemplateId)
    const exs = await db.exercises.bulkGet(rows.map((r) => r.exerciseId))
    const moved = moveInGroup(
      rows.map((r, i) => ({ ...r, muscleGroup: exs[i]?.muscleGroup ?? 'Otros' })),
      id,
      dir,
    ).map(({ muscleGroup: _g, ...r }) => r)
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
  const variant = data.variant?.trim().slice(0, MAX_NAME).trim() || undefined
  const name = data.name.trim().slice(0, MAX_NAME).trim()
  const ex: Exercise = {
    id: `custom-${exerciseSlug(name, variant)}-${newId().slice(0, 6)}`,
    name,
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

export async function setPlanMode(db: RodGymDB, planMode: PlanMode): Promise<void> {
  await db.transaction('rw', db.profile, async () => {
    const profile = await db.profile.get('me')
    await db.profile.put({ ...(profile ?? { id: 'me', units: 'kg' as const }), planMode })
  })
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
  return db.transaction('rw', db.trainingBlocks, async () => {
    const all = await db.trainingBlocks.toArray()
    const same = all.find((b) => b.startDate === startDate)
    if (same) throw new Error(`Ya hay un bloque (${same.name ?? 'sin nombre'}) que empieza ese día`)
    const block: TrainingBlock = { id: newId(), name: nextBlockName(all), startDate, weeks }
    await db.trainingBlocks.add(block)
    return block
  })
}

export async function deleteBlock(db: RodGymDB, id: string): Promise<void> {
  await db.trainingBlocks.delete(id)
}

/** Último día (inclusive) de un bloque. */
export const blockEndDate = (b: TrainingBlock): string => addDays(b.startDate, b.weeks.length * 7 - 1)

/**
 * Borra la rutina actual (días, sus ejercicios, semana, bloques y excepciones).
 * El catálogo se conserva. Con `history: true` borra además sesiones, series, cardio,
 * `profile.startDate` y todos los ejercicios propios; con `false` solo se borran los
 * ejercicios propios que no aparecen en el historial.
 */
export async function clearRoutine(db: RodGymDB, { history }: { history: boolean }): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.dayTemplates,
      db.templateExercises,
      db.weeklySplit,
      db.trainingBlocks,
      db.plannedDays,
      db.exercises,
      db.workoutSessions,
      db.setLogs,
      db.cardioLogs,
      db.profile,
    ],
    async () => {
      await Promise.all([
        db.dayTemplates.clear(),
        db.templateExercises.clear(),
        db.weeklySplit.clear(),
        db.trainingBlocks.clear(),
        db.plannedDays.clear(),
      ])
      if (history) {
        await Promise.all([db.workoutSessions.clear(), db.setLogs.clear(), db.cardioLogs.clear()])
        await db.profile.update('me', { startDate: undefined })
      }
      const used = new Set((await db.setLogs.toArray()).map((l) => l.exerciseId))
      await db.exercises.filter((e) => e.isCustom && !used.has(e.id)).delete()
    },
  )
}

/** Bloque que manda en `today`: de los que lo cubren, el de inicio más reciente. */
export function currentBlock(blocks: TrainingBlock[], today: string): TrainingBlock | undefined {
  return blocks
    .filter((b) => b.startDate <= today && today <= blockEndDate(b))
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
}
