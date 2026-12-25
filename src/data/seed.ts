import { ensureCatalog, exerciseSlug } from './catalog'
import { newId, type RodGymDB } from './db'
import type {
  BlockWeek,
  Intensity,
  TemplateExercise,
  TrainingBlock,
  Weekday,
} from './types'
import { ensureStartDate } from './profile'
import { addDays, todayStr, weekdayOf } from '../lib/dates'

/** [nombre, variante, series, repsMin, repsMax, rir, descanso s] */
type Line = [string, string | undefined, number, number, number, number, number]

const PECHO: Line[] = [
  ['Press banca', 'Barra', 4, 5, 8, 1, 150],
  ['Press inclinado', 'Mancuerna', 3, 8, 10, 2, 120],
  ['Press de pecho', 'Máquina', 3, 8, 12, 2, 90],
  ['Aperturas', 'Polea', 3, 10, 15, 1, 75],
  ['Elevaciones laterales', 'Mancuerna', 3, 12, 15, 1, 60],
  ['Extensión de tríceps', 'Polea', 3, 10, 12, 1, 60],
  ['Press francés', 'Barra', 3, 8, 12, 2, 75],
]
const ESPALDA: Line[] = [
  ['Dominadas', undefined, 4, 6, 10, 2, 120],
  ['Jalón al pecho', 'Polea', 3, 8, 12, 2, 90],
  ['Remo con barra', 'Barra', 4, 6, 10, 2, 120],
  ['Remo sentado', 'Polea', 3, 10, 12, 2, 90],
  ['Face pull', 'Polea', 3, 12, 15, 2, 60],
  ['Curl de bíceps', 'Barra', 3, 8, 12, 1, 75],
  ['Curl martillo', 'Mancuerna', 3, 10, 12, 1, 60],
]
const PIERNA: Line[] = [
  ['Sentadilla', 'Hack squat', 4, 6, 6, 2, 150],
  ['Peso muerto rumano', 'Mancuerna', 3, 8, 8, 2, 120],
  ['Hip thrust', 'Máquina', 3, 8, 8, 2, 120],
  ['Prensa de piernas', 'Máquina', 3, 10, 12, 2, 120],
  ['Extensión de cuádriceps', 'Máquina', 3, 12, 15, 1, 75],
  ['Curl femoral tumbado', 'Máquina', 3, 10, 12, 1, 75],
  ['Elevación de gemelos de pie', 'Máquina', 4, 10, 15, 1, 60],
  ['Crunch en polea', 'Polea', 3, 12, 15, 1, 60],
  ['Elevación de piernas', 'Colgado', 3, 10, 15, 1, 60],
  ['Plancha', undefined, 3, 30, 45, 1, 60],
]
const ABS: Line[] = [
  ['Crunch en polea', 'Polea', 4, 12, 15, 1, 60],
  ['Elevación de piernas', 'Colgado', 4, 10, 15, 1, 60],
  ['Crunch', 'Máquina', 3, 12, 15, 1, 60],
  ['Giro ruso', 'Mancuerna', 3, 12, 20, 2, 45],
  ['Plancha', undefined, 3, 30, 45, 1, 60],
  ['Rueda abdominal', undefined, 3, 8, 12, 2, 60],
]

const I: Record<'H' | 'M' | 'L', Intensity> = { H: 'heavy', M: 'moderate', L: 'light' }

/** Patrón por semana, de lunes a domingo (H/M/L). Descarga = todo suave. */
const WEEK_PATTERNS: [string, string][] = [
  ['Base', 'HMHMMHM'],
  ['Sube un poco', 'HMHMHMM'],
  ['Aprieta', 'HHHMHHM'],
  ['Descarga', 'LLLLLLL'],
]

export function buildBlockWeeks(): BlockWeek[] {
  return WEEK_PATTERNS.map(([label, p]) => ({
    label,
    intensityPattern: Object.fromEntries(
      [...p].map((c, i) => [i + 1, I[c as 'H' | 'M' | 'L']]),
    ) as BlockWeek['intensityPattern'],
  }))
}

/** Lunes de la semana de `fecha`. */
export function mondayOf(fecha: string): string {
  return addDays(fecha, 1 - weekdayOf(fecha))
}

/** "Bloque N" con N = mayor número usado + 1. */
export function nextBlockName(blocks: { name?: string }[]): string {
  const max = blocks.reduce((m, b) => Math.max(m, Number(/^Bloque (\d+)$/.exec(b.name ?? '')?.[1] ?? 0)), 0)
  return `Bloque ${max + 1}`
}

/** Crea la rutina de ejemplo (catálogo, plantillas, split y bloque de 4 semanas). */
export async function loadExampleRoutine(db: RodGymDB, today = todayStr()): Promise<void> {
  await ensureCatalog(db)

  const defs: { key: string; name: string; hasCardio: boolean; lines: Line[] }[] = [
    { key: 'pecho', name: 'Pecho + run', hasCardio: true, lines: PECHO },
    { key: 'espalda', name: 'Espalda', hasCardio: false, lines: ESPALDA },
    { key: 'pierna', name: 'Pierna + ABS', hasCardio: false, lines: PIERNA },
    { key: 'abs', name: 'ABS + run', hasCardio: true, lines: ABS },
  ]
  const ids: Record<string, string> = {}
  const tes: TemplateExercise[] = []
  for (const d of defs) {
    const id = newId()
    ids[d.key] = id
    d.lines.forEach(([name, variant, sets, repsMin, repsMax, rir, rest], order) => {
      tes.push({
        id: newId(),
        dayTemplateId: id,
        exerciseId: exerciseSlug(name, variant),
        order,
        sets,
        repsMin,
        repsMax,
        rirTarget: rir,
        restSeconds: rest,
      })
    })
  }
  const split: Record<Weekday, string> = {
    1: ids.pecho!,
    2: ids.espalda!,
    3: ids.pierna!,
    4: ids.pecho!,
    5: ids.abs!,
    6: ids.espalda!,
    7: ids.pierna!,
  }
  await db.transaction(
    'rw',
    [db.dayTemplates, db.templateExercises, db.weeklySplit, db.trainingBlocks],
    async () => {
      await db.dayTemplates.bulkAdd(defs.map((d, i) => ({ id: ids[d.key]!, name: d.name, hasCardio: d.hasCardio, order: i })))
      await db.templateExercises.bulkAdd(tes)
      await db.weeklySplit.bulkPut(
        ([1, 2, 3, 4, 5, 6, 7] as Weekday[]).map((w) => ({ weekday: w, dayTemplateId: split[w] })),
      )
      // Si ya hay un bloque que cubre hoy se respeta: no se duplica.
      const blocks = await db.trainingBlocks.toArray()
      const covered = blocks.some((b) => b.startDate <= today && today <= addDays(b.startDate, b.weeks.length * 7 - 1))
      if (!covered) {
        const block: TrainingBlock = {
          id: newId(),
          name: nextBlockName(blocks),
          startDate: mondayOf(today),
          weeks: buildBlockWeeks(),
        }
        await db.trainingBlocks.add(block)
      }
    },
  )
  await ensureStartDate(db, today)
}
