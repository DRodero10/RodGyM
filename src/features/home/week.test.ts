import { describe, expect, it } from 'vitest'
import type { PlanData } from '../../lib/plan'
import { buildWeek, greeting, setProgress } from './week'

const plan: PlanData = {
  weeklySplit: [1, 3, 5].map((weekday) => ({ weekday: weekday as 1 | 3 | 5, dayTemplateId: 'a' })),
  plannedDays: [],
  trainingBlocks: [],
}

describe('semana de Inicio', () => {
  it('va de lunes a domingo aunque cruce de mes y marca hoy y los fallos', () => {
    const week = buildWeek('2026-12-30', plan, [{ id: 'a', name: 'Pecho + run' }], [{ date: '2026-12-30', status: 'partial' }])
    expect(week.map((d) => d.date)).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ])
    expect(week.map((d) => d.status)).toEqual(['skipped', null, 'partial', null, null, null, null])
    expect(week[4]!.nameLines[0]).toBe('Pecho')
    expect(week[2]!.isToday).toBe(true)
  })

  it('saluda según la hora', () => {
    expect([5, 6, 12, 13, 20, 21].map(greeting)).toEqual([
      'Buenas noches', 'Buenos días', 'Buenos días', 'Buenas tardes', 'Buenas tardes', 'Buenas noches',
    ])
  })

  it('cuenta las series sin pasarse del objetivo', () => {
    const logs = [1, 2, 3, 3, 4].map((setNumber) => ({ exerciseId: 'x', setNumber }))
    expect(setProgress([{ exerciseId: 'x', sets: 3 }, { exerciseId: 'y', sets: 2 }], logs)).toEqual({ done: 3, total: 5 })
  })
})
