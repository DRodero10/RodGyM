import { describe, expect, it } from 'vitest'
import type { SessionStatus, SetLog } from '../data/types'
import { addDays } from './dates'
import {
  bestOf,
  changeSinceFirst,
  exerciseProgress,
  mostTrained,
  muscleLevel,
  musclesOf,
  niceTicks,
  recentRecords,
  setsByMuscle,
  summarize,
  trainedDates,
  weekStart,
  weekStreak,
  weeklyCounts,
  weeklyGoal,
} from './stats'

const session = (date: string, status: SessionStatus = 'done') => ({ id: date, date, status })
const set = (date: string, exerciseId: string, weightKg: number, reps: number) => ({
  sessionId: date,
  exerciseId,
  weightKg,
  reps,
})
const catalog = [
  { id: 'banca', name: 'Press banca', variant: 'Barra' },
  { id: 'dom', name: 'Dominadas' },
  { id: 'plancha', name: 'Plancha', unit: 'seconds' as const },
]
const TODAY = '2026-12-10' // jueves

describe('días, semanas y racha', () => {
  it('partial cuenta; skipped y futuro no; sin duplicados', () => {
    const dates = trainedDates(
      [
        session('2026-12-01', 'done'),
        session('2026-12-02', 'partial'),
        session('2026-12-03', 'skipped'),
        session('2026-12-01', 'partial'),
        session('2026-12-11', 'done'),
      ],
      TODAY,
    )
    expect([...dates].sort()).toEqual(['2026-12-01', '2026-12-02'])
  })

  it('días del mes y total (fechas desordenadas)', () => {
    const dates = new Set(['2026-12-05', '2025-12-05', '2026-11-30', '2026-12-01'])
    expect(summarize(dates, 2, TODAY)).toMatchObject({ monthDays: 2, total: 4 })
  })

  it('semana lunes–domingo', () => {
    expect(weekStart('2026-12-13')).toBe('2026-12-07') // domingo
    expect(weekStart('2026-12-07')).toBe('2026-12-07') // lunes
    const weeks = weeklyCounts(new Set(['2026-12-06', '2026-12-07']), TODAY, 12)
    expect(weeks).toHaveLength(12)
    expect(weeks.at(-2)).toEqual({ start: '2026-11-30', days: 1, current: false })
    expect(weeks.at(-1)).toEqual({ start: '2026-12-07', days: 1, current: true })
  })

  it('racha que cruza de año', () => {
    // Semanas del 21 dic 2026, 28 dic 2026 (acaba en 2027) y 4 ene 2027.
    const dates = new Set(['2026-12-21', '2026-12-22', '2026-12-31', '2027-01-03', '2027-01-04', '2027-01-05'])
    expect(weekStreak(dates, 2, '2027-01-07')).toBe(3)
  })

  it('la semana en curso sin cumplir no rompe la racha; una pasada sin cumplir sí', () => {
    const dates = new Set(['2026-11-16', '2026-11-17', '2026-11-30', '2026-12-01', '2026-12-07'])
    expect(weekStreak(dates, 2, TODAY)).toBe(1)
    expect(weekStreak(dates, 0, TODAY)).toBe(2) // objetivo 0: basta un entreno
    expect(weekStreak(new Set(), 3, TODAY)).toBe(0)
  })

  it('objetivo semanal ignora descansos y plantillas borradas', () => {
    const split = [
      { weekday: 1 as const, dayTemplateId: 'a' },
      { weekday: 2 as const, dayTemplateId: null },
      { weekday: 3 as const, dayTemplateId: 'borrada' },
    ]
    expect(weeklyGoal(split, [{ id: 'a' }])).toBe(1)
    expect(weeklyGoal(split)).toBe(2)
  })
})

describe('progreso por ejercicio', () => {
  const sessions = [session('2026-12-03'), session('2026-10-01'), session('2026-12-01'), session('2026-12-08', 'skipped')]
  const sets = [
    set('2026-12-03', 'banca', 80, 5),
    set('2026-10-01', 'banca', 60, 8),
    set('2026-12-01', 'banca', 70, 5),
    set('2026-12-01', 'banca', 65, 12),
    set('2026-12-08', 'banca', 200, 1), // skipped
    set('2026-12-01', 'dom', 0, 8),
    set('2026-12-03', 'dom', 0, 10),
    set('2026-12-01', 'plancha', 0, 45),
    set('2026-10-01', 'fantasma', 20, 10),
    set('no-existe', 'banca', 300, 1),
  ]
  const list = exerciseProgress(sessions, sets, catalog, TODAY)
  const by = (id: string) => list.find((e) => e.id === id)!

  it('un punto por día, ordenados, con máximo peso y 1RM', () => {
    const banca = by('banca')
    expect(banca.name).toBe('Press banca · Barra')
    expect(banca.points.map((p) => p.date)).toEqual(['2026-10-01', '2026-12-01', '2026-12-03'])
    expect(banca.points[1]!.maxWeight).toBe(70)
    expect(banca.points[1]!.best1RM).toBeCloseTo(91) // 65 × 12
    expect(mostTrained(list)!.id).toBe('banca')
  })

  it('0 kg, por tiempo y ejercicio borrado', () => {
    expect(by('dom').metric).toBe('reps')
    expect(by('plancha')).toMatchObject({ metric: 'seconds' })
    expect(by('plancha').points[0]!.maxReps).toBe(45)
    expect(by('fantasma')).toMatchObject({ name: 'Ejercicio eliminado', metric: 'weight' })
    expect(list.at(-1)!.id).toBe('fantasma') // el menos reciente, al final
  })

  it('mejor marca (primer día que se logró) y cambio desde la primera sesión', () => {
    const banca = by('banca')
    expect(bestOf(banca.points, (p) => p.maxWeight)).toEqual({ value: 80, date: '2026-12-03' })
    const change = changeSinceFirst('weight', banca.points)!
    expect(change.delta).toBe(20)
    expect(change.percent).toBeCloseTo(33.33, 1)
    expect(changeSinceFirst('seconds', by('plancha').points)).toBeNull()
  })

  it('récords recientes', () => {
    const records = recentRecords(list, TODAY)
    expect(records.map((r) => r.exerciseId)).toEqual(['dom', 'banca'])
    // Valor anterior a la ventana → marca actual, aunque se batiera dos veces.
    expect(records[1]).toMatchObject({ kind: 'weight', previous: 60, value: 80, date: '2026-12-03' })
    expect(records[0]).toMatchObject({ kind: 'reps', previous: 8, value: 10 })
    expect(recentRecords(list, '2027-03-01')).toEqual([])
  })

  it('récord solo de 1RM', () => {
    const l = exerciseProgress(
      [session('2026-12-01'), session('2026-12-02')],
      [set('2026-12-01', 'banca', 80, 3), set('2026-12-02', 'banca', 80, 6)],
      catalog,
      TODAY,
    )
    expect(recentRecords(l, TODAY)[0]).toMatchObject({ kind: '1rm', date: '2026-12-02' })
  })
})

describe('ejes', () => {
  it('niceTicks cubre el rango', () => {
    expect(niceTicks(62, 97)).toEqual([60, 70, 80, 90, 100])
    const flat = niceTicks(50, 50)
    expect(flat[0]!).toBeLessThanOrEqual(50)
    expect(flat.at(-1)!).toBeGreaterThanOrEqual(50)
  })
})

describe('rendimiento', () => {
  it('dos años de datos se calculan rápido', () => {
    const sessions = []
    const sets: Omit<SetLog, 'id' | 'setNumber'>[] = []
    for (let i = 0; i < 730; i++) {
      if (i % 7 > 4) continue
      const date = addDays('2025-01-01', i)
      sessions.push(session(date))
      for (let e = 0; e < 8; e++) {
        for (let s = 0; s < 4; s++) sets.push(set(date, `ex${(i + e) % 40}`, 40 + i / 20 + s, 8))
      }
    }
    expect(sets.length).toBeGreaterThan(15_000)
    const t0 = performance.now()
    const today = '2026-12-31'
    const dates = trainedDates(sessions, today)
    summarize(dates, 5, today)
    weeklyCounts(dates, today)
    const list = exerciseProgress(sessions, sets, [], today)
    recentRecords(list, today)
    expect(performance.now() - t0).toBeLessThan(1000)
    expect(list).toHaveLength(40)
  })
})

describe('series por músculo', () => {
  const exercises = [
    { id: 'banca', muscleGroup: 'Pecho' },
    { id: 'remo', muscleGroup: 'Espalda' },
    { id: 'pierna', muscleGroup: 'Pierna' },
    { id: 'correr', muscleGroup: 'Cardio' },
    { id: 'full', muscleGroup: 'Cuerpo completo' },
  ]
  const run = (
    sets: ReturnType<typeof set>[],
    sessions: ReturnType<typeof session>[],
    days = 7,
  ) => setsByMuscle(sets, sessions, exercises, addDays(TODAY, 1 - days), TODAY)

  it('respeta el periodo (extremos incluidos) y no cuenta fechas futuras', () => {
    const dates = ['2026-12-03', '2026-12-04', TODAY, '2026-12-11']
    const sets = dates.map((d) => set(d, 'banca', 60, 8))
    const sessions = dates.map((d) => session(d))
    expect(run(sets, sessions).sets.Pecho).toBe(2)
    expect(run(sets, sessions, 30).sets.Pecho).toBe(3)
  })

  it('ignora sesiones skipped, series sin sesión y series sin reps', () => {
    const sets = [
      set('2026-12-08', 'banca', 60, 8),
      set('2026-12-09', 'remo', 40, 10),
      set('2026-12-07', 'remo', 40, 10),
      set(TODAY, 'remo', 40, 0),
    ]
    const sessions = [session('2026-12-08', 'partial'), session('2026-12-09', 'skipped'), session(TODAY)]
    const out = run(sets, sessions)
    expect(out.sets.Pecho).toBe(1)
    expect(out.sets.Espalda).toBe(0)
    expect(out.other).toBe(0)
  })

  it('ejercicio borrado, cardio y cuerpo completo van aparte', () => {
    const sets = ['borrado', 'correr', 'full'].map((id) => set(TODAY, id, 0, 10))
    const out = run(sets, [session(TODAY)])
    expect(out.other).toBe(3)
    expect(Object.values(out.sets).every((n) => n === 0)).toBe(true)
  })

  it('un grupo genérico suma en todos sus músculos', () => {
    const out = run([set(TODAY, 'pierna', 100, 8)], [session(TODAY)])
    expect(out.sets).toMatchObject({ Cuádriceps: 1, Femoral: 1, Glúteo: 1, Gemelo: 1, Pecho: 0 })
    expect(musclesOf('brazos')).toEqual(['Bíceps', 'Tríceps'])
    expect(musclesOf('ABS')).toEqual(['Abdomen'])
    expect(musclesOf('Otros')).toEqual([])
  })

  it('niveles relativos al máximo', () => {
    expect([0, 1, 6, 7, 13, 19, 24].map((n) => muscleLevel(n, 24))).toEqual([0, 1, 1, 2, 3, 4, 4])
    expect(muscleLevel(0, 0)).toBe(0)
  })
})
