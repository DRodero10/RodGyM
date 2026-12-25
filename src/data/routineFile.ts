import { CATALOG, MUSCLE_GROUPS, ensureCatalog, exerciseSlug } from './catalog'
import { newId, type RodGymDB } from './db'
import { pruneDanglingExceptions } from './plannedDays'
import { ensureStartDate } from './profile'
import type { DayTemplate, Exercise, TemplateExercise, Weekday } from './types'
import { todayStr } from '../lib/dates'

/** Formato "rodgym-rutina" v1: ver docs/IMPORTAR-RUTINA.md. */
export const FORMAT = 'rodgym-rutina'
export const FORMAT_VERSION = 1
/** Longitud máxima de nombres (día, ejercicio, variante y grupo). */
export const MAX_NAME = 60

export const WEEK_KEYS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'] as const
export type WeekKey = (typeof WEEK_KEYS)[number]

export interface RoutineExercise {
  nombre: string
  variante?: string
  grupo?: string
  series: number
  repsMin: number
  repsMax: number
  rir: number
  descansoSeg: number
  unidad: 'reps' | 'segundos'
  nota?: string
}
export interface RoutineDay {
  nombre: string
  cardio: boolean
  ejercicios: RoutineExercise[]
}
export interface RoutineFile {
  nombre?: string
  dias: RoutineDay[]
  /** Clave = weekday 1..7; valor = nombre del día o null (descanso). */
  semana?: Partial<Record<Weekday, string | null>>
}
export type ParseResult = { ok: true; routine: RoutineFile } | { ok: false; errors: string[] }

/** Minúsculas, sin tildes, sin signos y con espacios simples. */
export function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Normaliza y quita el plural simple ("es"/"s" final) de cada palabra. */
export function normPlural(s: string): string {
  return norm(s)
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.length > 4 && w.endsWith('es') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w))
    .join(' ')
}

/** Clave para comparar nombres de día: sin mayúsculas, tildes ni espacios sobrantes. */
export function nameKey(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

/** `base` recortado a MAX_NAME, con sufijo " (2)", " (3)"… si ya está en `taken` (claves de `nameKey`). */
export function uniqueName(base: string, taken: Set<string>): string {
  let name = base.slice(0, MAX_NAME).trim()
  for (let n = 2; taken.has(nameKey(name)); n++) {
    const suffix = ` (${n})`
    name = base.slice(0, MAX_NAME - suffix.length).trim() + suffix
  }
  taken.add(nameKey(name))
  return name
}

/** Devuelve el primer objeto JSON `{ ... }` completo del texto (tolera ```json y texto alrededor). */
function extractObject(text: string): string | null {
  const start = text.indexOf('{')
  if (start < 0) return null
  let depth = 0
  let inStr = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]!
    if (inStr) {
      if (c === '\\') i++
      else if (c === '"') inStr = false
    } else if (c === '"') inStr = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return text.slice(start, i + 1)
  }
  return null
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function parseRoutineFile(text: string): ParseResult {
  const chunk = extractObject(text)
  if (!chunk) return { ok: false, errors: ['No encuentro ningún objeto JSON ({ ... }) en el texto.'] }
  let raw: unknown
  try {
    raw = JSON.parse(chunk)
  } catch (e) {
    return { ok: false, errors: [`El texto no es un JSON válido: ${(e as Error).message}`] }
  }
  if (!isObj(raw)) return { ok: false, errors: ['El contenido debe ser un objeto JSON.'] }

  const errors: string[] = []
  if (raw.formato !== FORMAT) errors.push(`"formato" debe ser "${FORMAT}".`)
  if (raw.version !== FORMAT_VERSION) errors.push(`"version" debe ser ${FORMAT_VERSION}.`)

  const str = (v: unknown, path: string, required = false, max = MAX_NAME): string | undefined => {
    const dot = path.lastIndexOf('.')
    const where = dot >= 0 ? path.slice(0, dot) : path
    const field = dot >= 0 ? path.slice(dot + 1) : path
    if (v === undefined || v === null || v === '') {
      if (required) errors.push(`${where}: falta "${field}"`)
      return undefined
    }
    if (typeof v !== 'string') {
      errors.push(`${path}: debe ser texto`)
      return undefined
    }
    const t = v.trim()
    if (!t && required) errors.push(`${where}: falta "${field}"`)
    if (t.length > max) errors.push(`${path}: demasiado largo (máximo ${max} caracteres)`)
    return t || undefined
  }
  const int = (v: unknown, path: string, min: number, max: number): number | undefined => {
    if (v === undefined || v === null) return undefined
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) {
      errors.push(`${path}: debe ser un número entero entre ${min} y ${max}`)
      return undefined
    }
    return v
  }

  const nombre = str(raw.nombre, 'nombre', false, Infinity)?.slice(0, MAX_NAME)
  const dias: RoutineDay[] = []
  if (!Array.isArray(raw.dias) || raw.dias.length === 0) {
    errors.push('dias: debe haber al menos un día')
  } else {
    raw.dias.forEach((d: unknown, i: number) => {
      const dp = `dias[${i}]`
      if (!isObj(d)) return void errors.push(`${dp}: debe ser un objeto`)
      const dn = str(d.nombre, `${dp}.nombre`, true)
      if (d.cardio !== undefined && typeof d.cardio !== 'boolean') errors.push(`${dp}.cardio: debe ser true o false`)
      const ejercicios: RoutineExercise[] = []
      if (!Array.isArray(d.ejercicios)) {
        errors.push(`${dp}.ejercicios: debe ser una lista (puede estar vacía: [])`)
      } else {
        d.ejercicios.forEach((x: unknown, j: number) => {
          const p = `${dp}.ejercicios[${j}]`
          if (!isObj(x)) return void errors.push(`${p}: debe ser un objeto`)
          const en = str(x.nombre, `${p}.nombre`, true)
          const variante = str(x.variante, `${p}.variante`)
          const grupo = str(x.grupo, `${p}.grupo`)
          const nota = str(x.nota, `${p}.nota`, false, Infinity)
          const series = int(x.series, `${p}.series`, 1, 20)
          let repsMin = int(x.repsMin, `${p}.repsMin`, 1, 100)
          let repsMax = int(x.repsMax, `${p}.repsMax`, 1, 100)
          const rir = int(x.rir, `${p}.rir`, 0, 10)
          const descansoSeg = int(x.descansoSeg, `${p}.descansoSeg`, 0, 900)
          let unidad: 'reps' | 'segundos' = 'reps'
          if (x.unidad !== undefined && x.unidad !== null) {
            if (x.unidad === 'reps' || x.unidad === 'segundos') unidad = x.unidad
            else errors.push(`${p}.unidad: debe ser "reps" o "segundos"`)
          }
          if (repsMin === undefined && repsMax === undefined) {
            repsMin = 8
            repsMax = 12
          } else {
            repsMin ??= repsMax
            repsMax ??= repsMin
          }
          if (repsMin! > repsMax!) errors.push(`${p}: repsMin (${repsMin}) no puede ser mayor que repsMax (${repsMax})`)
          if (!en) return
          ejercicios.push({
            nombre: en,
            ...(variante ? { variante } : {}),
            ...(grupo ? { grupo } : {}),
            series: series ?? 3,
            repsMin: repsMin!,
            repsMax: repsMax!,
            rir: rir ?? 2,
            descansoSeg: descansoSeg ?? 90,
            unidad,
            ...(nota ? { nota } : {}),
          })
        })
      }
      if (dn) dias.push({ nombre: dn, cardio: d.cardio === true, ejercicios })
    })
    const seen = new Set<string>()
    dias.forEach((d, i) => {
      const k = nameKey(d.nombre)
      if (seen.has(k)) errors.push(`dias[${i}].nombre: "${d.nombre}" está repetido`)
      seen.add(k)
    })
  }

  let semana: RoutineFile['semana']
  if (raw.semana !== undefined && raw.semana !== null) {
    if (!isObj(raw.semana)) errors.push('semana: debe ser un objeto')
    else {
      semana = {}
      const byKey = new Map(dias.map((d) => [nameKey(d.nombre), d.nombre]))
      const byNorm = new Map(dias.map((d) => [norm(d.nombre), d.nombre]))
      for (const [k, v] of Object.entries(raw.semana)) {
        const idx = WEEK_KEYS.indexOf(norm(k) as WeekKey)
        if (idx < 0) {
          errors.push(`semana.${k}: día de la semana desconocido (usa lunes…domingo)`)
          continue
        }
        if (v === null || v === undefined || v === '') semana[(idx + 1) as Weekday] = null
        else if (typeof v !== 'string') errors.push(`semana.${k}: debe ser el nombre de un día o null`)
        else {
          const found = byKey.get(nameKey(v)) ?? byNorm.get(norm(v))
          if (found) semana[(idx + 1) as Weekday] = found
          else errors.push(`semana.${k}: "${v}" no es ningún día de la rutina`)
        }
      }
    }
  }

  if (errors.length) return { ok: false, errors }
  return { ok: true, routine: { ...(nombre ? { nombre } : {}), dias, ...(semana ? { semana } : {}) } }
}

/** Empareja nombre+variante con la lista de ejercicios (catálogo + propios). */
export function matchExercise(nombre: string, variante: string | undefined, exercises: Exercise[]): Exercise | null {
  const n = normPlural(nombre)
  const v = variante ? normPlural(variante) : ''
  if (!n) return null
  const full = v ? `${n} ${v}` : n
  const key = (e: Exercise) => normPlural(e.name) + (e.variant ? ` ${normPlural(e.variant)}` : '')
  const exact = exercises.find((e) => key(e) === full)
  if (exact) return exact
  const sameName = exercises.filter((e) => normPlural(e.name) === n)
  if (sameName.length === 0) return null
  if (!v) return sameName.find((e) => !e.variant) ?? sameName[0]!
  // Con variante pedida que no coincide: solo se acepta el ejercicio único de ese nombre si no tiene variante.
  return sameName.length === 1 && !sameName[0]!.variant ? sameName[0]! : null
}

function resolveGroup(grupo: string | undefined, sameName: Exercise | undefined): string {
  if (grupo) {
    const g = MUSCLE_GROUPS.find((m) => norm(m) === norm(grupo))
    if (g) return g
  }
  if (sameName) return sameName.muscleGroup
  if (grupo) return grupo.charAt(0).toUpperCase() + grupo.slice(1)
  return 'Otros'
}

export interface PreviewExercise {
  ex: RoutineExercise
  /** Ejercicio existente emparejado; undefined = se creará como propio. */
  existing?: Exercise
}
export interface PreviewDay {
  nombre: string
  cardio: boolean
  ejercicios: PreviewExercise[]
}

async function allExercises(db: RodGymDB): Promise<Exercise[]> {
  const stored = await db.exercises.toArray()
  const ids = new Set(stored.map((e) => e.id))
  return [...stored, ...CATALOG.filter((c) => !ids.has(c.id))]
}

export async function previewImport(routine: RoutineFile, db: RodGymDB): Promise<PreviewDay[]> {
  const list = await allExercises(db)
  return routine.dias.map((d) => ({
    nombre: d.nombre,
    cardio: d.cardio,
    ejercicios: d.ejercicios.map((ex) => {
      const existing = matchExercise(ex.nombre, ex.variante, list)
      if (!existing) list.push(makeExercise(ex, list)) // los repetidos dentro del archivo cuentan como ya creados
      return { ex, ...(existing ? { existing } : {}) }
    }),
  }))
}

function makeExercise(ex: RoutineExercise, list: Exercise[]): Exercise {
  const sameName = list.find((e) => normPlural(e.name) === normPlural(ex.nombre))
  return {
    id: `custom-${exerciseSlug(ex.nombre, ex.variante)}-${newId().slice(0, 6)}`,
    name: ex.nombre,
    ...(ex.variante ? { variant: ex.variante } : {}),
    muscleGroup: resolveGroup(ex.grupo, sameName),
    isCustom: true,
    ...(ex.unidad === 'segundos' ? { unit: 'seconds' as const } : {}),
  }
}

export async function applyImport(
  routine: RoutineFile,
  db: RodGymDB,
  mode: 'replace' | 'add',
): Promise<{ diasCreados: number; ejerciciosNuevos: number }> {
  await ensureCatalog(db)
  let ejerciciosNuevos = 0
  await db.transaction(
    'rw',
    [db.exercises, db.dayTemplates, db.templateExercises, db.weeklySplit, db.plannedDays],
    async () => {
      const list = await db.exercises.toArray()
      if (mode === 'replace') {
        await db.templateExercises.clear()
        await db.dayTemplates.clear()
        await db.weeklySplit.clear()
      }
      const existingDays = await db.dayTemplates.toArray()
      let order = existingDays.reduce((m, t) => Math.max(m, t.order ?? -1), -1) + 1
      const taken = new Set(existingDays.map((t) => nameKey(t.name)))
      const idByName = new Map<string, string>()

      for (const d of routine.dias) {
        const name = uniqueName(d.nombre, taken)
        const day: DayTemplate = { id: newId(), name, hasCardio: d.cardio, order: order++ }
        await db.dayTemplates.add(day)
        idByName.set(nameKey(d.nombre), day.id)
        const tes: TemplateExercise[] = []
        for (const [i, ex] of d.ejercicios.entries()) {
          let found = matchExercise(ex.nombre, ex.variante, list)
          if (!found) {
            found = makeExercise(ex, list)
            list.push(found)
            await db.exercises.add(found)
            ejerciciosNuevos++
          }
          tes.push({
            id: newId(),
            dayTemplateId: day.id,
            exerciseId: found.id,
            order: i,
            sets: ex.series,
            repsMin: ex.repsMin,
            repsMax: ex.repsMax,
            rirTarget: ex.rir,
            restSeconds: ex.descansoSeg,
            ...(ex.nota ? { note: ex.nota } : {}),
          })
        }
        await db.templateExercises.bulkAdd(tes)
      }

      if (routine.semana || mode === 'replace') {
        for (let w = 1; w <= 7; w++) {
          const wd = w as Weekday
          const has = routine.semana && wd in routine.semana
          if (!has && mode === 'add') continue
          const target = routine.semana?.[wd]
          await db.weeklySplit.put({ weekday: wd, dayTemplateId: target ? (idByName.get(nameKey(target)) ?? null) : null })
        }
      }
      if (mode === 'replace') await pruneDanglingExceptions(db)
    },
  )
  await ensureStartDate(db, todayStr())
  return { diasCreados: routine.dias.length, ejerciciosNuevos }
}

export async function exportRoutine(db: RodGymDB) {
  const days = (await db.dayTemplates.toArray()).sort(
    (a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || a.name.localeCompare(b.name, 'es'),
  )
  const tes = await db.templateExercises.toArray()
  const exs = new Map((await db.exercises.toArray()).map((e) => [e.id, e] as const))
  const split = new Map((await db.weeklySplit.toArray()).map((s) => [s.weekday, s.dayTemplateId] as const))
  // Lo exportado siempre debe poder importarse: los datos antiguos repetidos o fuera de rango se ajustan.
  const taken = new Set<string>()
  const nameById = new Map(days.map((d) => [d.id, uniqueName(d.name.trim() || 'Día', taken)] as const))
  const int = (v: number, min: number, max: number) =>
    Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : min
  const cut = (s: string) => s.slice(0, MAX_NAME).trim()
  return {
    formato: FORMAT,
    version: FORMAT_VERSION,
    nombre: 'Mi rutina',
    dias: days.map((d) => ({
      nombre: nameById.get(d.id)!,
      cardio: d.hasCardio,
      ejercicios: tes
        .filter((t) => t.dayTemplateId === d.id)
        .sort((a, b) => a.order - b.order)
        .map((t) => {
          const e = exs.get(t.exerciseId)
          const repsMin = int(t.repsMin, 1, 100)
          return {
            nombre: cut(e?.name ?? t.exerciseId),
            ...(e?.variant ? { variante: cut(e.variant) } : {}),
            grupo: cut(e?.muscleGroup ?? 'Otros'),
            series: int(t.sets, 1, 20),
            repsMin,
            repsMax: int(t.repsMax, repsMin, 100),
            ...(t.rirTarget !== undefined ? { rir: int(t.rirTarget, 0, 10) } : {}),
            ...(t.restSeconds !== undefined ? { descansoSeg: int(t.restSeconds, 0, 900) } : {}),
            unidad: e?.unit === 'seconds' ? 'segundos' : 'reps',
            ...(t.note ? { nota: t.note } : {}),
          }
        }),
    })),
    semana: Object.fromEntries(
      WEEK_KEYS.map((k, i) => {
        const id = split.get((i + 1) as Weekday)
        return [k, (id && nameById.get(id)) || null]
      }),
    ),
  }
}

export async function exportRoutineJson(db: RodGymDB): Promise<string> {
  return JSON.stringify(await exportRoutine(db), null, 2)
}
