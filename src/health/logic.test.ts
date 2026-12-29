import { describe, expect, it } from 'vitest'
import { formatDuration, formatSteps, lastDates, lastNightSleep, mergeIntervals, stepsByDay } from './logic'

/** ISO de una hora local de diciembre de 2026. */
const at = (day: number, hour: number, min = 0) => new Date(2026, 11, day, hour, min).toISOString()
const session = (a: string, b: string, stages?: [string, string, string][]) => ({
  startDate: a,
  endDate: b,
  stages: stages?.map(([stage, startDate, endDate]) => ({ stage, startDate, endDate })),
})
const TODAY = '2026-12-29'

describe('pasos por día', () => {
  it('lastDates acaba en hoy y cruza de mes', () => {
    expect(lastDates('2027-01-02', 4)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
  })

  it('suma por día local, deja a 0 los días sin datos e ignora lo de fuera', () => {
    const samples = [
      { startDate: at(27, 23), value: 100 },
      { startDate: at(29, 0), value: 200.4 },
      { startDate: at(29, 23), value: 300 },
      { startDate: at(20, 12), value: 999 },
    ]
    expect(stepsByDay(samples, lastDates(TODAY, 3))).toEqual([
      { date: '2026-12-27', steps: 100 },
      { date: '2026-12-28', steps: 0 },
      { date: '2026-12-29', steps: 500 },
    ])
  })
})

describe('sueño de la última noche', () => {
  it('une intervalos solapados o cercanos', () => {
    expect(mergeIntervals([[5, 8], [0, 3], [2, 4], [11, 12]])).toEqual([[0, 4], [5, 8], [11, 12]])
    expect(mergeIntervals([[0, 4], [5, 8]], 1)).toEqual([[0, 8]])
  })

  it('no cuenta dos veces las sesiones solapadas de dos fuentes', () => {
    const night = lastNightSleep([session(at(28, 23), at(29, 7)), session(at(28, 23, 30), at(29, 7, 12))], TODAY)!
    expect(night).toMatchObject({ start: at(28, 23), end: at(29, 7, 12), minutes: 8 * 60 + 12, stages: [] })
  })

  it('suma una noche partida y descarta el hueco y la siesta', () => {
    const night = lastNightSleep(
      [session(at(28, 23), at(29, 3)), session(at(29, 3, 30), at(29, 7)), session(at(29, 12), at(29, 13))],
      TODAY,
    )!
    expect(night).toMatchObject({ start: at(28, 23), end: at(29, 7), minutes: 450 })
  })

  it('solo mira de las 18:00 de ayer a las 14:00 de hoy', () => {
    expect(lastNightSleep([session(at(27, 23), at(28, 7)), session(at(29, 15), at(29, 16))], TODAY)).toBeNull()
    expect(lastNightSleep([], TODAY)).toBeNull()
  })

  it('resta el tiempo despierto y no duplica fases de sesiones solapadas', () => {
    const night = lastNightSleep(
      [
        session(at(29, 0), at(29, 6), [
          ['light', at(29, 0), at(29, 2)],
          ['awake', at(29, 2), at(29, 2, 30)],
          ['deep', at(29, 2, 30), at(29, 6)],
        ]),
        session(at(29, 1), at(29, 5), [['rem', at(29, 1), at(29, 5)]]),
      ],
      TODAY,
    )!
    expect(night.minutes).toBe(330)
    expect(night.stages).toEqual([
      { phase: 'light', minutes: 120 },
      { phase: 'awake', minutes: 30 },
      { phase: 'deep', minutes: 210 },
    ])
  })
})

describe('formatos', () => {
  it('duración y pasos', () => {
    expect(formatDuration(432)).toBe('7 h 12 min')
    expect(formatDuration(480)).toBe('8 h')
    expect(formatDuration(45)).toBe('45 min')
    expect(formatSteps(999)).toBe('999')
    expect(formatSteps(12345)).toBe('12.345')
  })
})
