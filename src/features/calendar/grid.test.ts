import { describe, expect, it } from 'vitest'
import { buildMonthGrid, splitName, parseMonthParam } from './grid'
import type { PlanData } from '../../lib/plan'

const plan: PlanData = {
  // lunes: T1 (Pecho + run), martes: T2 (Pierna), resto descanso
  weeklySplit: [
    { weekday: 1, dayTemplateId: 'T1' },
    { weekday: 2, dayTemplateId: 'T2' },
  ],
  plannedDays: [],
  trainingBlocks: [
    { id: 'b', startDate: '2026-12-01', weeks: [{ label: 'Base', intensityPattern: { 1: 'heavy', 2: 'light' } }] },
  ],
}
const templates = [
  { id: 'T1', name: 'Pecho + run' },
  { id: 'T2', name: 'Pierna' },
]

describe('splitName', () => {
  it('parte por " + "', () => {
    expect(splitName('Pecho + run')).toEqual(['Pecho', '+ run'])
    expect(splitName('Pierna')).toEqual(['Pierna'])
  })
})

describe('buildMonthGrid', () => {
  // Diciembre 2026 empieza en martes y tiene 31 días
  const grid = buildMonthGrid(2026, 12, '2026-12-09', plan, templates, [
    { date: '2026-12-01', status: 'done' },
    { date: '2026-12-07', status: 'partial' },
    { date: '2026-12-03', status: 'skipped' },
  ])

  it('semanas de 7 con huecos antes del día 1 y al final', () => {
    expect(grid.every((w) => w.length === 7)).toBe(true)
    expect(grid).toHaveLength(5)
    expect(grid[0]![0]).toBeNull()
    expect(grid[0]![1]!.day).toBe(1)
    expect(grid[4]![3]!.day).toBe(31)
    expect(grid[4]![4]).toBeNull()
  })

  it('estado de sesión y días planificados pasados sin sesión', () => {
    const cell = (d: number) => grid.flat().find((c) => c?.day === d)!
    expect(cell(1).status).toBe('done')
    expect(cell(7).status).toBe('partial')
    expect(cell(8).status).toBe('skipped') // martes pasado planificado sin sesión
    expect(cell(3).status).toBe('skipped') // sesión skipped en día de descanso
    expect(cell(2).status).toBeNull() // miércoles... descanso pasado sin sesión
  })

  it('hoy y futuro sin marca; hoy marcado', () => {
    const cell = (d: number) => grid.flat().find((c) => c?.day === d)!
    expect(cell(9).isToday).toBe(true)
    expect(cell(9).status).toBeNull() // miércoles descanso
    expect(cell(14).status).toBeNull() // lunes futuro
    expect(cell(14).isFuture).toBe(true)
  })

  it('hoy planificado sin sesión no es "no entrené"', () => {
    const g = buildMonthGrid(2026, 12, '2026-12-08', plan, templates, [])
    expect(g.flat().find((c) => c?.day === 8)!.status).toBeNull()
  })

  it('nombre e intensidad', () => {
    const c1 = grid.flat().find((c) => c?.day === 7)!
    expect(c1.nameLines).toEqual(['Pecho', '+ run'])
    expect(c1.intensity).toBe('heavy')
    const rest = grid.flat().find((c) => c?.day === 2)!
    expect(rest.nameLines).toEqual([])
    expect(rest.intensity).toBeNull()
  })

  it('gana done sobre partial/skipped si hay varias sesiones', () => {
    const g = buildMonthGrid(2026, 12, '2026-12-09', plan, templates, [
      { date: '2026-12-07', status: 'skipped' },
      { date: '2026-12-07', status: 'done' },
    ])
    expect(g.flat().find((c) => c?.day === 7)!.status).toBe('done')
  })
})

describe('buildMonthGrid con startDate', () => {
  const sessions = [{ date: '2026-12-01', status: 'done' as const }]
  const g = buildMonthGrid(2026, 12, '2026-12-10', plan, templates, sessions, '2026-12-10')
  const cell = (d: number) => g.flat().find((c) => c?.day === d)!

  it('sin ✕ antes de startDate, pero con tipo de día y marca si hay sesión', () => {
    expect(cell(8).isBeforeStart).toBe(true)
    expect(cell(8).status).toBeNull() // martes planificado, anterior al inicio
    expect(cell(8).nameLines).toEqual(['Pierna'])
    expect(cell(8).intensity).not.toBeUndefined()
    expect(cell(1).status).toBe('done')
  })
  it('desde startDate funciona como siempre', () => {
    expect(cell(10).isBeforeStart).toBe(false)
    const g2 = buildMonthGrid(2026, 12, '2026-12-10', plan, templates, [], '2026-12-08')
    expect(g2.flat().find((c) => c?.day === 8)!.status).toBe('skipped')
    expect(g2.flat().find((c) => c?.day === 7)!.status).toBeNull()
  })
})

describe('parseMonthParam', () => {
  it('acepta AAAA-MM y rechaza lo demás', () => {
    expect(parseMonthParam('2026-11')).toEqual({ year: 2026, month: 11 })
    for (const bad of [null, '', '2026-13', '2026-1', 'x']) expect(parseMonthParam(bad)).toBeUndefined()
  })
})
