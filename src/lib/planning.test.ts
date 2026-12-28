import { describe, expect, it } from 'vitest'
import type { PlannedDay, SessionStatus, Weekday } from '../data/types'
import { buildMonthGrid } from '../features/calendar/grid'
import { monthProgress } from './calc'
import { addDays, weekdayOf } from './dates'
import { findBlockWeek, resolveDay, resolveRange, type PlanData } from './plan'
import { planPostpone } from './postpone'

// Diciembre de 2026: el lunes es día 7.
const LUN = '2026-12-07'
const MAR = '2026-12-08'
const MIE = '2026-12-09'
const JUE = '2026-12-10'
const VIE = '2026-12-11'
const SAB = '2026-12-12'
const DOM = '2026-12-13'

const templates = [
  { id: 'C', name: 'Pierna', order: 2 },
  { id: 'A', name: 'Pecho', order: 0 },
  { id: 'B', name: 'Espalda', order: 1 },
]
/** Gimnasio lunes, martes, jueves y viernes. */
const split: PlanData['weeklySplit'] = [
  { weekday: 1, dayTemplateId: 'A' },
  { weekday: 2, dayTemplateId: 'B' },
  { weekday: 3, dayTemplateId: null },
  { weekday: 4, dayTemplateId: 'C' },
  { weekday: 5, dayTemplateId: 'A' },
]
const session = (date: string, dayTemplateId: string | null, status: SessionStatus = 'done') => ({ date, dayTemplateId, status })
const weekly: PlanData = { weeklySplit: split, plannedDays: [], trainingBlocks: [], dayTemplates: templates }
const inOrder = (today: string, sessions: PlanData['sessions'] = [], plannedDays: PlannedDay[] = []): PlanData => ({
  ...weekly,
  mode: 'sequence',
  today,
  sessions,
  plannedDays,
})
const ids = (data: PlanData, from = LUN, to = DOM) => resolveRange(from, to, data).map((r) => r.dayTemplateId ?? '-').join('')

describe('modo semanal', () => {
  /** La regla anterior: excepción > split > descanso. */
  const reference = (date: string, data: PlanData) => {
    const e = data.plannedDays.find((p) => p.date === date)
    const known = new Set(data.dayTemplates!.map((t) => t.id))
    const ok = (id: string | null) => id === null || known.has(id)
    const fromSplit = data.weeklySplit.find((w) => w.weekday === weekdayOf(date))?.dayTemplateId ?? null
    const id = e?.dayTemplateId !== undefined && ok(e.dayTemplateId) ? e.dayTemplateId : ok(fromSplit) ? fromSplit : null
    const bw = findBlockWeek(date, data.trainingBlocks)
    const week = bw?.block.weeks[bw.weekNumber - 1]
    return [id, id === null ? null : (e?.intensity ?? week?.intensityPattern[weekdayOf(date)] ?? 'moderate')]
  }

  it('es idéntico al plan fijo, con o sin sesiones y con mode explícito o no', () => {
    const base: PlanData = {
      ...weekly,
      weeklySplit: [...split, { weekday: 6 as Weekday, dayTemplateId: 'borrada' }],
      plannedDays: [
        { date: MIE, dayTemplateId: 'C', intensity: 'heavy' },
        { date: JUE, dayTemplateId: null },
        { date: VIE, dayTemplateId: 'borrada' },
        { date: SAB, dayTemplateId: 'B', postponed: true },
      ],
      trainingBlocks: [{ id: 'b', startDate: LUN, weeks: [{ label: 'Base', intensityPattern: { 1: 'heavy', 5: 'light' } }] }],
    }
    const variants: PlanData[] = [base, { ...base, mode: 'weekly', today: JUE, sessions: [session(MAR, 'C'), session(LUN, 'B')] }]
    for (const data of variants) {
      for (let d = '2026-11-01'; d < '2027-02-01'; d = addDays(d, 1)) {
        const r = resolveDay(d, data)
        expect([r.dayTemplateId, r.intensity], d).toEqual(reference(d, base))
      }
    }
  })
})

describe('modo en orden', () => {
  it('sigue el orden de los tipos de día en los días de gimnasio', () => {
    expect(ids(inOrder(LUN))).toBe('AB-CA--')
  })

  it('fallar el martes pasa su entreno al jueves', () => {
    const data = inOrder(JUE, [session(LUN, 'A')])
    // El martes muestra lo que tocaba y el jueves lo mismo: no avanzó.
    expect(ids(data)).toBe('AB-BC--')
    expect(ids(data, addDays(LUN, 7), addDays(LUN, 11))).toBe('AB-CA')
  })

  it('done y partial avanzan; skipped no', () => {
    expect(resolveDay(MAR, inOrder(MAR, [session(LUN, 'A', 'partial')])).dayTemplateId).toBe('B')
    expect(resolveDay(MAR, inOrder(MAR, [session(LUN, 'A', 'skipped')])).dayTemplateId).toBe('A')
    // Hoy marcado "No entrené": mañana (día de gimnasio) toca lo mismo.
    const data = inOrder(LUN, [session(LUN, 'A', 'skipped')])
    expect(ids(data, LUN, MAR)).toBe('AA')
  })

  it('avanza desde la plantilla que de verdad se hizo', () => {
    expect(resolveDay(MAR, inOrder(MAR, [session(LUN, 'B')])).dayTemplateId).toBe('C')
  })

  it('entrenar en un día de descanso cuenta, avanza y se muestra', () => {
    const data = inOrder(JUE, [session(LUN, 'A'), session(MAR, 'B'), session(MIE, 'C')])
    expect(ids(data)).toBe('ABCAB--')
  })

  it('las excepciones mandan y la proyección sigue desde ellas', () => {
    expect(ids(inOrder(LUN, [], [{ date: LUN, dayTemplateId: 'C' }]))).toBe('CA-BC--')
    // Descanso a propósito en un día de gimnasio: no avanza.
    expect(ids(inOrder(LUN, [], [{ date: MAR, dayTemplateId: null }]))).toBe('A--BC--')
  })

  it('ignora las excepciones de "Aplazar"', () => {
    const moved: PlannedDay[] = [
      { date: LUN, dayTemplateId: null, postponed: true },
      { date: MIE, dayTemplateId: 'B', postponed: true },
    ]
    expect(ids(inOrder(LUN, [], moved))).toBe('AB-CA--')
    expect(resolveDay(LUN, inOrder(LUN, [], moved)).isException).toBe(false)
  })

  it('los días antes de empezar no cuentan y una sesión anterior sí avanza', () => {
    const sessions = [session(LUN, 'A')]
    const plan = inOrder(JUE, sessions)
    const progress = monthProgress(2026, 12, JUE, plan, sessions, MAR)
    expect(progress.planned).toBe(2) // martes y jueves
    const grid = buildMonthGrid(2026, 12, JUE, plan, templates, sessions, MAR).flat()
    const cell = (d: string) => grid.find((c) => c?.date === d)!
    expect(cell(MAR).status).toBe('skipped')
    expect(cell(MAR).nameLines).toEqual(['Espalda'])
    expect(cell(JUE).nameLines).toEqual(['Espalda'])
    expect(cell('2026-12-04').status).toBeNull()
  })

  it('antes de startDate no hay plan, salvo lo hecho', () => {
    const data = { ...inOrder(JUE, [session(LUN, 'B')]), startDate: MIE }
    expect(ids(data)).toBe('B--CA--')
  })

  it('plantillas borradas, sin plantillas o sin split no rompen', () => {
    expect(ids(inOrder(JUE, [session(LUN, 'borrada'), session(MAR, null)]))).toBe('AA-AB--')
    expect(ids({ ...inOrder(JUE, [session(LUN, 'A')]), dayTemplates: [] })).toBe('-------')
    expect(ids({ ...inOrder(JUE), weeklySplit: [] })).toBe('-------')
    expect(ids(inOrder(JUE, [], [{ date: JUE, dayTemplateId: 'borrada' }]), JUE, JUE)).toBe('A')
  })

  it('la intensidad sigue el día de la semana del bloque', () => {
    const data: PlanData = {
      ...inOrder(JUE),
      trainingBlocks: [{ id: 'b', startDate: LUN, weeks: [{ label: 'Base', intensityPattern: { 4: 'heavy' } }] }],
    }
    expect(resolveDay(JUE, data)).toMatchObject({ intensity: 'heavy', blockWeekLabel: 'Base' })
  })
})

describe('aplazar', () => {
  const none = new Set<string>()
  const apply = (data: PlanData, moves: { date: string; dayTemplateId: string | null }[]): PlanData => ({
    ...data,
    plannedDays: [...data.plannedDays, ...moves.map((m) => ({ ...m, postponed: true }))],
  })

  it('hoy pasa a mañana y empuja hasta el descanso', () => {
    const p = planPostpone(LUN, LUN, weekly, none)!
    expect(p.target).toBe(MAR)
    expect(p.lost).toBeNull()
    expect(ids(apply(weekly, p.moves))).toBe('-ABCA--') // el miércoles absorbe
  })

  it('un día pasado pasa a hoy', () => {
    const p = planPostpone(LUN, JUE, weekly, none)!
    expect(p.target).toBe(JUE)
    expect(ids(apply(weekly, p.moves))).toBe('-B-ACA-') // el sábado absorbe
  })

  it('sin descanso antes del domingo se pierde el último y no sale de la semana', () => {
    const full: PlanData = {
      ...weekly,
      weeklySplit: ([1, 2, 3, 4, 5, 6, 7] as Weekday[]).map((w) => ({ weekday: w, dayTemplateId: w % 2 ? 'A' : 'B' })),
    }
    const p = planPostpone(VIE, VIE, full, none)!
    expect(p.lost).toBe('A') // el del domingo
    expect(p.moves.map((m) => m.date)).toEqual([VIE, SAB, DOM])
    expect(planPostpone(DOM, DOM, full, none)).toBeNull()
  })

  it('salta los días con algo registrado', () => {
    const p = planPostpone(MAR, JUE, weekly, new Set([JUE]))!
    expect(p.target).toBe(VIE)
    expect(p.moves.map((m) => m.date)).toEqual([MAR, VIE, SAB])
  })

  it('no se puede: descanso, futuro, con sesión, semana pasada, antes de empezar o en orden', () => {
    expect(planPostpone(MIE, JUE, weekly, none)).toBeNull()
    expect(planPostpone(VIE, JUE, weekly, none)).toBeNull()
    expect(planPostpone(MAR, JUE, weekly, new Set([MAR]))).toBeNull()
    expect(planPostpone(LUN, addDays(LUN, 7), weekly, none)).toBeNull()
    expect(planPostpone(LUN, JUE, weekly, none, MAR)).toBeNull()
    expect(planPostpone(MAR, JUE, inOrder(JUE), none)).toBeNull()
  })
})
