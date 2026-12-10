import type { RodGymDB } from './db'
import type { Equipment, Exercise } from './types'

export const MUSCLE_GROUPS = [
  'Pecho',
  'Espalda',
  'Hombro',
  'Bíceps',
  'Tríceps',
  'Cuádriceps',
  'Femoral',
  'Glúteo',
  'Gemelo',
  'Abdomen',
  'Cardio',
] as const

/** Id estable a partir de nombre y variante: "Sentadilla", "Hack squat" -> "sentadilla-hack-squat". */
export function exerciseSlug(name: string, variant?: string): string {
  return [name, variant]
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

type Row = [
  muscleGroup: string,
  name: string,
  variant: string | undefined,
  pattern: string,
  equipment: Equipment,
  avoidFor?: string[],
]

const G: Equipment = 'full_gym'
const D: Equipment = 'dumbbells'
const B: Equipment = 'bodyweight'

const rows: Row[] = [
  // Pecho
  ['Pecho', 'Press banca', 'Barra', 'empuje horizontal', G, ['shoulder']],
  ['Pecho', 'Press banca', 'Mancuerna', 'empuje horizontal', D, ['shoulder']],
  ['Pecho', 'Press inclinado', 'Mancuerna', 'empuje horizontal', D, ['shoulder']],
  ['Pecho', 'Press inclinado', 'Máquina', 'empuje horizontal', G],
  ['Pecho', 'Press de pecho', 'Máquina', 'empuje horizontal', G],
  ['Pecho', 'Aperturas', 'Mancuerna', 'aislamiento pecho', D, ['shoulder']],
  ['Pecho', 'Aperturas', 'Polea', 'aislamiento pecho', G],
  ['Pecho', 'Pec deck', 'Máquina', 'aislamiento pecho', G],
  ['Pecho', 'Fondos en paralelas', 'Peso corporal', 'empuje horizontal', B, ['shoulder']],
  ['Pecho', 'Flexiones', undefined, 'empuje horizontal', B],
  // Espalda
  ['Espalda', 'Dominadas', undefined, 'tirón vertical', B, ['shoulder']],
  ['Espalda', 'Jalón al pecho', 'Polea', 'tirón vertical', G],
  ['Espalda', 'Remo con barra', 'Barra', 'tirón horizontal', G, ['lowback']],
  ['Espalda', 'Remo con mancuerna', 'Mancuerna', 'tirón horizontal', D],
  ['Espalda', 'Remo sentado', 'Polea', 'tirón horizontal', G],
  ['Espalda', 'Remo', 'Máquina', 'tirón horizontal', G],
  ['Espalda', 'Remo en punta', 'Barra', 'tirón horizontal', G, ['lowback']],
  ['Espalda', 'Pullover', 'Polea', 'tirón vertical', G],
  ['Espalda', 'Peso muerto', 'Barra', 'bisagra de cadera', G, ['lowback']],
  ['Espalda', 'Face pull', 'Polea', 'tirón horizontal', G],
  // Hombro
  ['Hombro', 'Press militar', 'Barra', 'empuje vertical', G, ['shoulder', 'lowback']],
  ['Hombro', 'Press de hombro', 'Mancuerna', 'empuje vertical', D, ['shoulder']],
  ['Hombro', 'Press de hombro', 'Máquina', 'empuje vertical', G, ['shoulder']],
  ['Hombro', 'Elevaciones laterales', 'Mancuerna', 'aislamiento hombro', D],
  ['Hombro', 'Elevaciones laterales', 'Polea', 'aislamiento hombro', G],
  ['Hombro', 'Pájaros', 'Mancuerna', 'aislamiento hombro', D],
  ['Hombro', 'Pájaros', 'Máquina', 'aislamiento hombro', G],
  // Bíceps
  ['Bíceps', 'Curl de bíceps', 'Barra', 'flexión de codo', G],
  ['Bíceps', 'Curl de bíceps', 'Mancuerna', 'flexión de codo', D],
  ['Bíceps', 'Curl martillo', 'Mancuerna', 'flexión de codo', D],
  ['Bíceps', 'Curl predicador', 'Máquina', 'flexión de codo', G],
  ['Bíceps', 'Curl en polea', 'Polea', 'flexión de codo', G],
  // Tríceps
  ['Tríceps', 'Extensión de tríceps', 'Polea', 'extensión de codo', G],
  ['Tríceps', 'Press francés', 'Barra', 'extensión de codo', G],
  ['Tríceps', 'Extensión sobre la cabeza', 'Mancuerna', 'extensión de codo', D],
  ['Tríceps', 'Fondos en banco', 'Peso corporal', 'extensión de codo', B, ['shoulder']],
  ['Tríceps', 'Press cerrado', 'Barra', 'extensión de codo', G, ['shoulder']],
  // Cuádriceps
  ['Cuádriceps', 'Sentadilla', 'Hack squat', 'sentadilla', G, ['knee']],
  ['Cuádriceps', 'Sentadilla', 'Barra', 'sentadilla', G, ['knee', 'lowback']],
  ['Cuádriceps', 'Sentadilla', 'Multipower', 'sentadilla', G, ['knee']],
  ['Cuádriceps', 'Sentadilla goblet', 'Mancuerna', 'sentadilla', D, ['knee']],
  ['Cuádriceps', 'Prensa de piernas', 'Máquina', 'sentadilla', G, ['knee']],
  ['Cuádriceps', 'Extensión de cuádriceps', 'Máquina', 'extensión de rodilla', G, ['knee']],
  ['Cuádriceps', 'Zancadas', 'Mancuerna', 'sentadilla', D, ['knee']],
  ['Cuádriceps', 'Sentadilla búlgara', 'Mancuerna', 'sentadilla', D, ['knee']],
  // Femoral
  ['Femoral', 'Peso muerto rumano', 'Mancuerna', 'bisagra de cadera', D, ['lowback']],
  ['Femoral', 'Peso muerto rumano', 'Barra', 'bisagra de cadera', G, ['lowback']],
  ['Femoral', 'Curl femoral tumbado', 'Máquina', 'flexión de rodilla', G],
  ['Femoral', 'Curl femoral sentado', 'Máquina', 'flexión de rodilla', G],
  ['Femoral', 'Buenos días', 'Barra', 'bisagra de cadera', G, ['lowback']],
  // Glúteo
  ['Glúteo', 'Hip thrust', 'Máquina', 'bisagra de cadera', G],
  ['Glúteo', 'Hip thrust', 'Barra', 'bisagra de cadera', G],
  ['Glúteo', 'Patada de glúteo', 'Polea', 'extensión de cadera', G],
  ['Glúteo', 'Abducción de cadera', 'Máquina', 'abducción', G],
  ['Glúteo', 'Puente de glúteo', 'Peso corporal', 'bisagra de cadera', B],
  // Gemelo
  ['Gemelo', 'Elevación de gemelos de pie', 'Máquina', 'gemelo', G],
  ['Gemelo', 'Elevación de gemelos sentado', 'Máquina', 'gemelo', G],
  ['Gemelo', 'Elevación de gemelos', 'Prensa', 'gemelo', G],
  // Abdomen
  ['Abdomen', 'Crunch', 'Máquina', 'core', G],
  ['Abdomen', 'Crunch en polea', 'Polea', 'core', G],
  ['Abdomen', 'Elevación de piernas', 'Colgado', 'core', B, ['shoulder']],
  ['Abdomen', 'Plancha', undefined, 'core', B],
  ['Abdomen', 'Rueda abdominal', undefined, 'core', B, ['lowback']],
  ['Abdomen', 'Elevación de piernas', 'Tumbado', 'core', B, ['lowback']],
  ['Abdomen', 'Giro ruso', 'Mancuerna', 'core', D, ['lowback']],
  // Cardio
  ['Cardio', 'Correr', 'Cinta', 'cardio', G, ['knee']],
  ['Cardio', 'Correr', 'Exterior', 'cardio', B, ['knee']],
  ['Cardio', 'Bicicleta estática', undefined, 'cardio', G],
  ['Cardio', 'Elíptica', undefined, 'cardio', G],
  ['Cardio', 'Remo', 'Ergómetro', 'cardio', G],
]

/** Ejercicios isométricos (objetivo en segundos). */
const SECONDS = new Set(['plancha'])

export const CATALOG: Exercise[] = rows.map(
  ([muscleGroup, name, variant, pattern, equipment, avoidFor]) => ({
    id: exerciseSlug(name, variant),
    name,
    ...(variant ? { variant } : {}),
    muscleGroup,
    pattern,
    equipment,
    ...(avoidFor ? { avoidFor } : {}),
    isCustom: false,
    ...(SECONDS.has(exerciseSlug(name, variant)) ? { unit: 'seconds' as const } : {}),
  }),
)

/** Inserta los ejercicios del catálogo que falten y actualiza `unit` de los existentes no personalizados. */
export async function ensureCatalog(db: RodGymDB): Promise<number> {
  const existing = new Map(
    (await db.exercises.toArray()).map((e) => [e.id, e] as const),
  )
  const missing = CATALOG.filter((e) => !existing.has(e.id))
  const changed: Exercise[] = []
  for (const c of CATALOG) {
    const e = existing.get(c.id)
    if (e && !e.isCustom && (e.unit ?? 'reps') !== (c.unit ?? 'reps')) {
      const { unit: _u, ...rest } = e
      changed.push(c.unit ? { ...rest, unit: c.unit } : rest)
    }
  }
  if (missing.length || changed.length) await db.exercises.bulkPut([...missing, ...changed]) // put: tolera llamadas concurrentes
  return missing.length
}
