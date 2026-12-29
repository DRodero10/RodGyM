import { describe, expect, it } from 'vitest'
import {
  average,
  circularMeanMinutes,
  currentStreak,
  dayName,
  daysOf,
  formatClock,
  HISTORY_MAX_DAYS,
  mergeHistory,
  nightName,
  packHistory,
  sleepByNight,
  sleepSummary,
  stepsSummary,
  stepTotals,
  trimHistory,
  unpackHistory,
  weekChunks,
  type History,
  type NightSummary,
} from './history'
import { addDays } from '../lib/dates'

const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m)
const iso = (day: number, h: number, m = 0) => at(day, h, m).toISOString()
const night = (day: number, minutes: number, bed = [23, 0], up = [7, 0], phases: Partial<NightSummary['phases']> = {}): NightSummary => ({
  start: at(bed[0]! >= 12 ? day - 1 : day, bed[0]!, bed[1]).getTime(),
  end: at(day, up[0]!, up[1]).getTime(),
  minutes,
  phases: { deep: 0, rem: 0, light: 0, asleep: 0, awake: 0, ...phases },
})

describe('stepTotals', () => {
  it('suma por día local y redondea', () => {
    const t = stepTotals([
      { startDate: iso(28, 0), value: 100.4 },
      { startDate: iso(28, 23), value: 50.2 },
      { startDate: iso(29, 0), value: 7 },
    ])
    expect([...t]).toEqual([['2026-12-28', 151], ['2026-12-29', 7]])
  })

  it('ignora ceros, negativos y basura: el día queda sin dato', () => {
    const t = stepTotals([
      { startDate: iso(28, 1), value: 0 },
      { startDate: iso(28, 2), value: -5 },
      { startDate: iso(28, 3), value: NaN },
      { startDate: 'x', value: 10 },
    ])
    expect(t.size).toBe(0)
  })
})

describe('sleepByNight', () => {
  const samples = [
    { startDate: iso(27, 23, 30), endDate: iso(28, 7), stages: [{ startDate: iso(28, 0), endDate: iso(28, 1), stage: 'deep' }] },
    { startDate: iso(28, 16), endDate: iso(28, 17) }, // siesta: fuera de la ventana
    { startDate: iso(29, 0, 15), endDate: iso(29, 6, 15) },
  ]

  it('asigna cada noche al día en que te levantas', () => {
    const out = sleepByNight(samples, ['2026-12-27', '2026-12-28', '2026-12-29'])
    expect([...out.keys()]).toEqual(['2026-12-28', '2026-12-29'])
    expect(out.get('2026-12-28')).toMatchObject({ minutes: 450, phases: { deep: 60 } })
    expect(out.get('2026-12-29')?.minutes).toBe(360)
  })

  it('no guarda noches de 0 minutos', () => {
    const awake = [{ startDate: iso(28, 1), endDate: iso(28, 2), stages: [{ startDate: iso(28, 1), endDate: iso(28, 2), stage: 'awake' }] }]
    expect(sleepByNight(awake, ['2026-12-28']).size).toBe(0)
  })
})

describe('mergeHistory y trimHistory', () => {
  const cache: History = {
    '2026-10-01': { steps: 111, sleep: null },
    '2026-12-28': { steps: 5000, sleep: night(28, 400) },
  }

  it('lo leído manda y lo que no llega se conserva', () => {
    const out = mergeHistory(cache, new Map([['2026-12-28', 6000], ['2026-12-29', 10]]), new Map())
    expect(out['2026-12-28']).toEqual({ steps: 6000, sleep: night(28, 400) })
    expect(out['2026-12-29']).toEqual({ steps: 10, sleep: null })
    expect(out['2026-10-01']).toEqual({ steps: 111, sleep: null })
    expect(cache['2026-12-28']!.steps).toBe(5000)
  })

  it('el sueño nuevo no borra los pasos', () => {
    const out = mergeHistory(cache, new Map(), new Map([['2026-12-28', night(28, 420)]]))
    expect(out['2026-12-28']).toEqual({ steps: 5000, sleep: night(28, 420) })
  })

  it('recorta los días más antiguos', () => {
    const many: History = {}
    for (let i = 0; i < HISTORY_MAX_DAYS + 5; i++) many[addDays('2025-01-01', i)] = { steps: i, sleep: null }
    const out = trimHistory(many)
    expect(Object.keys(out)).toHaveLength(HISTORY_MAX_DAYS)
    expect(out['2025-01-05']).toBeUndefined()
    expect(out['2025-01-06']).toBeDefined()
    expect(Object.keys(mergeHistory(cache, new Map(), new Map(), 1))).toEqual(['2026-12-28'])
  })
})

describe('formato guardado', () => {
  it('ida y vuelta, con y sin datos', () => {
    const history: History = {
      '2026-12-28': { steps: 8412, sleep: night(28, 432, [23, 40], [6, 52], { deep: 60, rem: 90, light: 282 }) },
      '2026-12-29': { steps: null, sleep: null },
    }
    expect(unpackHistory(JSON.parse(JSON.stringify(packHistory(history))))).toEqual(history)
  })

  it('descarta otras versiones y entradas rotas', () => {
    for (const raw of [null, 3, 'x', {}, { v: 2, d: {} }, { v: 1 }]) expect(unpackHistory(raw)).toEqual({})
    expect(unpackHistory({ v: 1, d: { nada: [1, null], '2026-12-01': 5, '2026-12-02': ['x', [1, 2]] } })).toEqual({
      '2026-12-02': { steps: null, sleep: null },
    })
  })
})

describe('resúmenes', () => {
  const history: History = {
    '2026-12-25': { steps: 9000, sleep: null },
    '2026-12-26': { steps: 4000, sleep: night(26, 480, [23, 30], [7, 30], { deep: 60, rem: 100, light: 320 }) },
    '2026-12-28': { steps: 12000, sleep: night(28, 360, [0, 30], [6, 30]) },
  }
  const dates = ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29']

  it('average ignora los días sin datos', () => {
    expect(average([10, null, 20])).toBe(15)
    expect(average([null])).toBeNull()
    expect(average([])).toBeNull()
  })

  it('pasos: media, total, mejor día y objetivo sobre los días con datos', () => {
    expect(stepsSummary(daysOf(history, dates), 8000)).toEqual({
      average: 8333,
      total: 25000,
      best: { date: '2026-12-28', steps: 12000 },
      reached: 2,
      withData: 3,
    })
    expect(stepsSummary(daysOf({}, dates), 8000)).toEqual({ average: null, total: 0, best: null, reached: 0, withData: 0 })
  })

  it('sueño: medias, extremos, horas medias y fases solo de noches con fases', () => {
    expect(sleepSummary(daysOf(history, dates))).toEqual({
      average: 420,
      longest: { date: '2026-12-26', minutes: 480 },
      shortest: { date: '2026-12-28', minutes: 360 },
      bedtime: 0,
      wake: 7 * 60,
      phases: { deep: 60, rem: 100, light: 320 },
      withData: 2,
    })
    expect(sleepSummary(daysOf({}, dates))).toMatchObject({ average: null, longest: null, bedtime: null, phases: null, withData: 0 })
  })
})

describe('currentStreak', () => {
  const h = (steps: Record<string, number>): History =>
    Object.fromEntries(Object.entries(steps).map(([d, n]) => [d, { steps: n, sleep: null }]))
  const today = '2026-12-29'

  it('cuenta hasta hoy si hoy ya cumple', () => {
    expect(currentStreak(h({ '2026-12-27': 9000, '2026-12-28': 9000, [today]: 8000 }), 8000, today)).toBe(3)
  })

  it('hoy sin cumplir (o sin datos) no la rompe', () => {
    expect(currentStreak(h({ '2026-12-27': 9000, '2026-12-28': 9000, [today]: 10 }), 8000, today)).toBe(2)
    expect(currentStreak(h({ '2026-12-28': 9000 }), 8000, today)).toBe(1)
  })

  it('un hueco o un día flojo la cortan', () => {
    expect(currentStreak(h({ '2026-12-26': 9000, '2026-12-28': 9000 }), 8000, today)).toBe(1)
    expect(currentStreak(h({ '2026-12-28': 100 }), 8000, today)).toBe(0)
    expect(currentStreak({}, 8000, today)).toBe(0)
  })

  it('cruza el año', () => {
    expect(currentStreak(h({ '2025-12-31': 9000, '2026-01-01': 9000 }), 8000, '2026-01-02')).toBe(2)
  })
})

describe('circularMeanMinutes', () => {
  it('promedia alrededor de medianoche', () => {
    expect(circularMeanMinutes([23 * 60 + 30, 30])).toBe(0)
    expect(circularMeanMinutes([23 * 60, 23 * 60 + 40])).toBe(23 * 60 + 20)
    expect(circularMeanMinutes([22 * 60, 1 * 60, 1 * 60])).toBeGreaterThanOrEqual(0)
    expect(circularMeanMinutes([22 * 60, 1 * 60, 1 * 60])).toBeLessThan(60)
  })

  it('sin datos o con horas opuestas no hay media', () => {
    expect(circularMeanMinutes([])).toBeNull()
    expect(circularMeanMinutes([0, 720])).toBeNull()
  })
})

describe('trozos y textos', () => {
  it('semanas desde el final', () => {
    expect(weekChunks([1, 2, 3, 4, 5, 6, 7, 8, 9])).toEqual([[1, 2], [3, 4, 5, 6, 7, 8, 9]])
    expect(weekChunks([])).toEqual([])
  })

  it('nombres de día, noche y hora', () => {
    expect(dayName('2026-12-29')).toBe('Mar 29 dic')
    expect(nightName('2026-12-28')).toBe('Noche del dom 27 dic')
    expect(nightName('2027-01-01')).toBe('Noche del jue 31 dic')
    expect(formatClock(23 * 60 + 5)).toBe('23:05')
    expect(formatClock(0)).toBe('00:00')
  })
})
