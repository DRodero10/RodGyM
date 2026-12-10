import { describe, expect, it } from 'vitest'
import { bestMarks, epley1RM, monthProgress } from './calc'
import type { PlanData } from './plan'

describe('1RM y mejor marca', () => {
  it('Epley', () => {
    expect(epley1RM(100, 0)).toBe(100)
    expect(epley1RM(100, 3)).toBeCloseTo(110)
    expect(epley1RM(60, 10)).toBeCloseTo(80)
  })
  it('bestMarks', () => {
    expect(bestMarks([])).toBeNull()
    const m = bestMarks([
      { weightKg: 100, reps: 3 }, // 110
      { weightKg: 80, reps: 10 }, // 106.7
      { weightKg: 105, reps: 1 }, // 108.5
    ])!
    expect(m.maxWeight).toBe(105)
    expect(m.best1RM).toBeCloseTo(110)
    expect(m.bestSet).toEqual({ weightKg: 100, reps: 3 })
  })
})

describe('monthProgress', () => {
  // Lunes (1), miércoles (3) y viernes (5) con plantilla.
  const plan: PlanData = {
    weeklySplit: [
      { weekday: 1, dayTemplateId: 'a' },
      { weekday: 3, dayTemplateId: 'b' },
      { weekday: 5, dayTemplateId: 'c' },
    ],
    plannedDays: [],
    trainingBlocks: [],
  }
  // Dic 2026: lunes 7, miércoles 9, viernes 11 ... el 1 es martes; 2 miércoles; 4 viernes.
  it('cuenta planificados y entrenados hasta hoy incluido', () => {
    // Del 1 al 10: miércoles 2, viernes 4, lunes 7, miércoles 9 = 4 planificados
    const sessions = [
      { date: '2026-12-02', status: 'done' as const },
      { date: '2026-12-04', status: 'partial' as const },
      { date: '2026-12-07', status: 'skipped' as const },
      { date: '2026-12-11', status: 'done' as const }, // futuro: no cuenta
    ]
    const p = monthProgress(2026, 12, '2026-12-10', plan, sessions)
    expect(p).toEqual({ daysInMonth: 31, trained: 2, planned: 4, percent: 50 })
  })
  it('incluye hoy', () => {
    const p = monthProgress(2026, 12, '2026-12-09', plan, [{ date: '2026-12-09', status: 'done' }])
    expect(p.planned).toBe(4)
    expect(p.trained).toBe(1)
    expect(p.percent).toBe(25)
  })
  it('sin planificados da 0 y mes pasado usa todo el mes', () => {
    expect(monthProgress(2026, 12, '2026-12-10', { ...plan, weeklySplit: [] }, []).percent).toBe(0)
    expect(monthProgress(2026, 11, '2026-12-10', plan, []).planned).toBe(13)
  })
  it('un mismo día con dos sesiones cuenta una vez; un mes futuro no cuenta', () => {
    const s = [
      { date: '2026-12-02', status: 'done' as const },
      { date: '2026-12-02', status: 'partial' as const },
    ]
    expect(monthProgress(2026, 12, '2026-12-10', plan, s).trained).toBe(1)
    expect(monthProgress(2027, 1, '2026-12-10', plan, [])).toMatchObject({ planned: 0, percent: 0 })
  })
})

describe('monthProgress con startDate', () => {
  const plan: PlanData = {
    weeklySplit: [
      { weekday: 1, dayTemplateId: 'a' },
      { weekday: 3, dayTemplateId: 'b' },
      { weekday: 5, dayTemplateId: 'c' },
    ],
    plannedDays: [],
    trainingBlocks: [],
  }
  it('los días anteriores a startDate no cuentan como planificados', () => {
    // Planificados del 1 al 10: 2, 4, 7, 9. Con inicio el 9: solo el 9.
    const p = monthProgress(2026, 12, '2026-12-10', plan, [{ date: '2026-12-09', status: 'done' }], '2026-12-09')
    expect(p).toEqual({ daysInMonth: 31, trained: 1, planned: 1, percent: 100 })
  })
  it('una sesión anterior a startDate sigue contando como entrenada', () => {
    const p = monthProgress(2026, 12, '2026-12-10', plan, [{ date: '2026-12-02', status: 'done' }], '2026-12-09')
    expect(p.trained).toBe(1)
    expect(p.planned).toBe(1)
  })
  it('startDate posterior al mes: 0 planificados; anterior: todo el mes', () => {
    expect(monthProgress(2026, 12, '2026-12-10', plan, [], '2027-01-01').planned).toBe(0)
    expect(monthProgress(2026, 12, '2026-12-10', plan, [], '2026-11-01').planned).toBe(4)
  })
})
