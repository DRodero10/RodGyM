import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { CATALOG, ensureCatalog } from './catalog'
import { RodGymDB } from './db'
import {
  applyImport,
  exportRoutine,
  exportRoutineJson,
  matchExercise,
  parseRoutineFile,
  previewImport,
  type RoutineFile,
} from './routineFile'

let db: RodGymDB
beforeEach(async () => {
  db = new RodGymDB(`test-${Math.random()}`)
  await db.open()
})

const sample = {
  formato: 'rodgym-rutina',
  version: 1,
  nombre: 'Rutina 4x10',
  dias: [
    {
      nombre: 'Pecho y Pierna',
      cardio: true,
      ejercicios: [
        { nombre: 'press banca', variante: 'Barra', series: 4, repsMin: 10, repsMax: 10, nota: 'o con mancuernas' },
        { nombre: 'Sentadillas', variante: 'Hack squat', grupo: 'cuadriceps' },
        { nombre: 'Marcha del granjero', grupo: 'antebrazo', unidad: 'segundos', repsMin: 30 },
      ],
    },
    { nombre: 'Espalda', ejercicios: [{ nombre: 'Dominadas' }] },
  ],
  semana: { lunes: 'pecho y pierna', martes: null, miércoles: 'Espalda' },
}

function parse(o: unknown): RoutineFile {
  const r = parseRoutineFile(JSON.stringify(o))
  if (!r.ok) throw new Error(r.errors.join('\n'))
  return r.routine
}

describe('parseRoutineFile', () => {
  it('aplica valores por defecto', () => {
    const r = parse(sample)
    expect(r.nombre).toBe('Rutina 4x10')
    const [a, b, c] = r.dias[0]!.ejercicios
    expect(a).toMatchObject({ series: 4, repsMin: 10, repsMax: 10, rir: 2, descansoSeg: 90, unidad: 'reps', nota: 'o con mancuernas' })
    expect(b).toMatchObject({ series: 3, repsMin: 8, repsMax: 12 })
    expect(c).toMatchObject({ repsMin: 30, repsMax: 30, unidad: 'segundos' })
    expect(r.dias[1]!.cardio).toBe(false)
    expect(r.semana).toEqual({ 1: 'Pecho y Pierna', 2: null, 3: 'Espalda' })
  })

  it('tolera ```json y texto alrededor', () => {
    const text = `Aquí tienes {tu rutina}:\n\`\`\`json\n${JSON.stringify(sample, null, 2)}\n\`\`\`\nSuerte con "{" y }`
    // el primer { del texto es "{tu rutina}", que no es JSON: debe fallar con error claro
    expect(parseRoutineFile(text).ok).toBe(false)
    const ok = `Aquí tienes:\n\`\`\`json\n${JSON.stringify(sample, null, 2)}\n\`\`\`\nSuerte con "}" y {`
    expect(parseRoutineFile(ok).ok).toBe(true)
  })

  it('informa errores con ruta', () => {
    const r = parseRoutineFile(
      JSON.stringify({
        formato: 'rodgym-rutina',
        version: 1,
        dias: [
          { nombre: 'A', ejercicios: [{ nombre: 'x' }] },
          { nombre: 'B', ejercicios: [{ nombre: 'y' }, { nombre: 'z' }, { variante: 'q', series: 99, repsMin: 20, repsMax: 10 }] },
        ],
        semana: { lunes: 'Pierna' },
      }),
    )
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.errors).toContain('dias[1].ejercicios[2]: falta "nombre"')
    expect(r.errors).toContain('dias[1].ejercicios[2].series: debe ser un número entero entre 1 y 20')
    expect(r.errors.some((e) => e.includes('repsMin'))).toBe(true)
    expect(r.errors).toContain('semana.lunes: "Pierna" no es ningún día de la rutina')
  })

  it('rechaza formato/versión/vacíos', () => {
    expect(parseRoutineFile('hola').ok).toBe(false)
    const r = parseRoutineFile('{"formato":"otra","version":2,"dias":[]}')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors).toHaveLength(3)
  })
})

describe('matchExercise', () => {
  it('empareja normalizando y con plural', () => {
    expect(matchExercise('press banca', 'Barra', CATALOG)?.id).toBe('press-banca-barra')
    expect(matchExercise('PRESS BANCA', 'mancuerna', CATALOG)?.id).toBe('press-banca-mancuerna')
    expect(matchExercise('Sentadillas', 'Hack squat', CATALOG)?.id).toBe('sentadilla-hack-squat')
    expect(matchExercise('Elevación laterales', 'Mancuernas', CATALOG)?.id).toBe('elevaciones-laterales-mancuerna')
    expect(matchExercise('Plancha', undefined, CATALOG)?.id).toBe('plancha')
    expect(matchExercise('Plancha', 'frontal', CATALOG)?.id).toBe('plancha')
    expect(matchExercise('Inventado', undefined, CATALOG)).toBeNull()
    expect(matchExercise('Press banca', 'Smith', CATALOG)).toBeNull()
  })
})

describe('applyImport', () => {
  it('previsualiza qué es nuevo', async () => {
    const p = await previewImport(parse(sample), db)
    expect(p[0]!.ejercicios.map((e) => !!e.existing)).toEqual([true, true, false])
  })

  it('replace: sustituye rutina y conserva historial', async () => {
    await ensureCatalog(db)
    await db.dayTemplates.put({ id: 'old', name: 'Viejo', hasCardio: false, order: 0 })
    await db.weeklySplit.put({ weekday: 5, dayTemplateId: 'old' })
    await db.workoutSessions.put({ id: 's1', date: '2026-12-01', dayTemplateId: 'old', status: 'done' })
    const res = await applyImport(parse(sample), db, 'replace')
    expect(res).toEqual({ diasCreados: 2, ejerciciosNuevos: 1 })
    const days = (await db.dayTemplates.toArray()).sort((a, b) => a.order! - b.order!)
    expect(days.map((d) => [d.name, d.order, d.hasCardio])).toEqual([['Pecho y Pierna', 0, true], ['Espalda', 1, false]])
    const split = Object.fromEntries((await db.weeklySplit.toArray()).map((s) => [s.weekday, s.dayTemplateId]))
    expect(split[1]).toBe(days[0]!.id)
    expect(split[3]).toBe(days[1]!.id)
    expect(split[2]).toBeNull()
    expect(split[5]).toBeNull()
    expect(await db.workoutSessions.count()).toBe(1)
    const custom = (await db.exercises.toArray()).find((e) => e.isCustom)!
    expect(custom).toMatchObject({ name: 'Marcha del granjero', muscleGroup: 'Antebrazo', unit: 'seconds' })
    const tes = await db.templateExercises.toArray()
    expect(tes.find((t) => t.note)?.note).toBe('o con mancuernas')
    expect((await db.profile.get('me'))?.startDate).toBeTruthy()
  })

  it('add: añade al final con sufijos y no toca el split sin semana', async () => {
    await applyImport(parse(sample), db, 'replace')
    const splitBefore = await db.weeklySplit.toArray()
    const noWeek = parse({ ...sample, semana: undefined })
    await applyImport(noWeek, db, 'add')
    await applyImport(noWeek, db, 'add')
    const days = (await db.dayTemplates.toArray()).sort((a, b) => a.order! - b.order!)
    expect(days.map((d) => d.name)).toEqual([
      'Pecho y Pierna', 'Espalda', 'Pecho y Pierna (2)', 'Espalda (2)', 'Pecho y Pierna (3)', 'Espalda (3)',
    ])
    expect(days.map((d) => d.order)).toEqual([0, 1, 2, 3, 4, 5])
    expect(await db.weeklySplit.toArray()).toEqual(splitBefore)
    expect((await db.exercises.toArray()).filter((e) => e.isCustom)).toHaveLength(1) // reutiliza el propio
  })

  it('add con semana apunta al día con sufijo', async () => {
    await applyImport(parse(sample), db, 'replace')
    await applyImport(parse(sample), db, 'add')
    const dup = (await db.dayTemplates.toArray()).find((d) => d.name === 'Pecho y Pierna (2)')!
    expect((await db.weeklySplit.get(1))?.dayTemplateId).toBe(dup.id)
  })

  it('round-trip export → parse → import', async () => {
    await applyImport(parse(sample), db, 'replace')
    const json = await exportRoutineJson(db)
    expect(json).toContain('\n  "formato"')
    const exported = await exportRoutine(db)
    const other = new RodGymDB(`test-${Math.random()}`)
    await other.open()
    await applyImport(parse(JSON.parse(json)), other, 'replace')
    const again = await exportRoutine(other)
    expect(again).toEqual(exported)
    expect(again.semana.lunes).toBe('Pecho y Pierna')
    expect(again.semana.domingo).toBeNull()
  })
})

describe('lo exportado siempre se puede importar', () => {
  const reparse = async () => parseRoutineFile(await exportRoutineJson(db))

  it('día sin ejercicios, nombres repetidos, largos y valores fuera de rango', async () => {
    await db.dayTemplates.bulkAdd([
      { id: 'a', name: 'Torso', hasCardio: false, order: 0 },
      { id: 'b', name: 'torso', hasCardio: false, order: 1 },
      { id: 'c', name: 'L'.repeat(90), hasCardio: false, order: 2 },
    ])
    await db.exercises.add({ id: 'x', name: 'E'.repeat(90), variant: 'V'.repeat(90), muscleGroup: 'Pecho', isCustom: true })
    await db.templateExercises.add({
      id: 't', dayTemplateId: 'b', exerciseId: 'x', order: 0,
      sets: 2.5, repsMin: 150, repsMax: 150, rirTarget: 15, restSeconds: 1200,
    })
    await db.weeklySplit.put({ weekday: 1, dayTemplateId: 'b' })
    const r = await reparse()
    if (!r.ok) throw new Error(r.errors.join())
    expect(r.routine.dias.map((d) => d.nombre)).toEqual(['Torso', 'torso (2)', 'L'.repeat(60)])
    expect(r.routine.dias[0]!.ejercicios).toEqual([])
    expect(r.routine.dias[1]!.ejercicios[0]).toMatchObject({ series: 3, repsMin: 100, repsMax: 100, rir: 10, descansoSeg: 900 })
    expect(r.routine.semana?.[1]).toBe('torso (2)')
    const other = new RodGymDB(`test-${Math.random()}`)
    await other.open()
    await applyImport(r.routine, other, 'replace')
    expect(await other.dayTemplates.count()).toBe(3)
  })

  it('rechaza nombres de más de 60 caracteres', () => {
    const r = parseRoutineFile(
      JSON.stringify({
        formato: 'rodgym-rutina',
        version: 1,
        dias: [{ nombre: 'd'.repeat(61), ejercicios: [{ nombre: 'e'.repeat(61) }] }],
      }),
    )
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors.filter((e) => e.includes('demasiado largo'))).toHaveLength(2)
  })
})
