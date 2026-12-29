import { describe, expect, it } from 'vitest'
import type { Medication, MedicationDose } from '../data/types'
import {
  advanceAligner,
  ALIGNER_LIMIT,
  alignerNotificationId,
  alignerReminders,
  alignerSummary,
  atTime,
  isLastAligner,
  nextAlignerChange,
  doseId,
  doseNotificationId,
  doseReminders,
  dosesOn,
  doseStatus,
  DOSE_LIMIT,
  formatMl,
  ID_RANGES,
  WATER_DEFAULTS,
  WATER_LIMIT,
  waterReminders,
  waterReminderTimes,
  waterSettings,
  type WaterState,
} from './reminders'

// 2026-12-09 es miércoles.
const at = (date: string, time: string) => atTime(date, time)
const hm = (d: Date) => `${String(d.getDate()).padStart(2, '0')} ${d.toTimeString().slice(0, 5)}`
const water = (over: Partial<WaterState> = {}, settings: Partial<WaterState['settings']> = {}): WaterState => ({
  now: at('2026-12-09', '08:00'),
  lastDrink: null,
  todayMl: 0,
  ...over,
  settings: { ...WATER_DEFAULTS, reminders: true, intervalMin: 120, ...settings },
})
const on = (state: WaterState, day: string) => waterReminderTimes(state).map(hm).filter((s) => s.startsWith(day))

const med = (over: Partial<Medication> = {}): Medication => ({
  id: 'm1',
  name: 'Ibuprofeno',
  dose: '1 comprimido',
  shape: 'round',
  color: 'red',
  times: ['08:00', '21:00'],
  days: [1, 2, 3, 4, 5, 6, 7],
  active: true,
  ...over,
})
const log = (date: string, time: string, over: Partial<MedicationDose> = {}): MedicationDose => ({
  id: doseId('m1', date, time),
  medicationId: 'm1',
  date,
  time,
  takenAt: '2026-12-09T10:00:00.000Z',
  ...over,
})

describe('ajustes de agua', () => {
  it('usa los valores por defecto si faltan o no valen', () => {
    expect(waterSettings(undefined)).toEqual(WATER_DEFAULTS)
    expect(waterSettings({ id: 'me', units: 'kg', waterGoalMl: -1, waterFrom: '25:00', waterIntervalMin: 0 })).toEqual(WATER_DEFAULTS)
    expect(waterSettings({ id: 'me', units: 'kg', waterGoalMl: 2500, waterReminders: true, waterTo: '23:30' })).toMatchObject({
      goalMl: 2500,
      reminders: true,
      to: '23:30',
    })
  })
  it('separa los millares', () => {
    expect([formatMl(250), formatMl(1250), formatMl(10000)]).toEqual(['250', '1.250', '10.000'])
  })
})

describe('avisos de agua', () => {
  it('desactivados: ninguno', () => {
    expect(waterReminderTimes(water({}, { reminders: false }))).toEqual([])
  })
  it('cada X minutos dentro de la franja, ambos extremos incluidos', () => {
    expect(on(water({}, { from: '09:00', to: '15:00' }), '09')).toEqual(['09 09:00', '09 11:00', '09 13:00', '09 15:00'])
  })
  it('nunca en el pasado ni en este mismo instante', () => {
    expect(on(water({ now: at('2026-12-09', '11:00') }, { to: '15:00' }), '09')).toEqual(['09 13:00', '09 15:00'])
  })
  it('cuenta desde el último trago y al día siguiente vuelve al inicio de la franja', () => {
    const state = water({ now: at('2026-12-09', '10:10'), lastDrink: at('2026-12-09', '10:10') }, { to: '15:00' })
    expect(on(state, '09')).toEqual(['09 12:10', '09 14:10'])
    expect(on(state, '10')[0]).toBe('10 09:00')
  })
  it('un trago justo antes de la franja retrasa el primero', () => {
    expect(on(water({ lastDrink: at('2026-12-09', '08:00') }, { to: '13:00' }), '09')).toEqual(['09 10:00', '09 12:00'])
  })
  it('un trago antiguo no desplaza la franja', () => {
    expect(on(water({ lastDrink: at('2026-12-08', '15:00') }), '09')[0]).toBe('09 09:00')
  })
  it('con el objetivo cumplido no avisa hoy, pero sí mañana', () => {
    const state = water({ todayMl: 2000 })
    expect(on(state, '09')).toEqual([])
    expect(on(state, '10')[0]).toBe('10 09:00')
    expect(on(water({ todayMl: 1999 }), '09').length).toBeGreaterThan(0)
  })
  it('franja que cruza la medianoche', () => {
    const settings = { from: '22:00', to: '02:00' }
    expect(waterReminderTimes(water({ now: at('2026-12-09', '23:00') }, settings)).slice(0, 3).map(hm)).toEqual([
      '10 00:00',
      '10 02:00',
      '10 22:00',
    ])
    // Pasada la medianoche sigue abierta la franja de ayer.
    expect(hm(waterReminderTimes(water({ now: at('2026-12-10', '00:30') }, settings))[0]!)).toBe('10 02:00')
  })
  it('objetivo cumplido antes de medianoche: lo de después es otro día', () => {
    const state = water({ now: at('2026-12-09', '21:00'), todayMl: 3000 }, { from: '22:00', to: '02:00' })
    expect(hm(waterReminderTimes(state)[0]!)).toBe('10 00:00')
  })
  it('se queda en 48 h y 48 avisos, sin repetidos', () => {
    const state = water({}, { intervalMin: 30, from: '00:00', to: '00:00' })
    const times = waterReminderTimes(state).map((d) => d.getTime())
    expect(times).toHaveLength(WATER_LIMIT)
    expect(new Set(times).size).toBe(times.length)
    const sparse = waterReminderTimes(water({}, { intervalMin: 180 }))
    expect(sparse.at(-1)!.getTime() - state.now.getTime()).toBeLessThanOrEqual(48 * 3_600_000)
  })
  it('ids estables y en su rango', () => {
    const a = waterReminders(water())
    const b = waterReminders(water({ now: at('2026-12-09', '08:30') }))
    expect(a.map((r) => r.id)).toEqual(b.map((r) => r.id))
    expect(a.every((r) => r.id >= ID_RANGES.water[0] && r.id < ID_RANGES.water[1])).toBe(true)
    expect(a[0]!.title).toBe('Hora de beber agua 💧')
  })
})

describe('tomas', () => {
  it('solo los días elegidos y las activas, ordenadas por hora', () => {
    const list = [med({ times: ['21:00', '08:00'] }), med({ id: 'm2', name: 'B', times: ['09:00'], days: [3] }), med({ id: 'm3', active: false })]
    expect(dosesOn('2026-12-09', list, []).map((d) => `${d.time} ${d.medication.id}`)).toEqual(['08:00 m1', '09:00 m2', '21:00 m1'])
    expect(dosesOn('2026-12-10', list, []).map((d) => d.medication.id)).toEqual(['m1', 'm1'])
  })
  it('estados', () => {
    const [a, b] = dosesOn('2026-12-09', [med()], [log('2026-12-09', '08:00')])
    const now = at('2026-12-09', '22:00')
    expect([doseStatus(a!, now), doseStatus(b!, now)]).toEqual(['taken', 'late'])
    expect(doseStatus(b!, at('2026-12-09', '20:00'))).toBe('pending')
    expect(doseStatus({ ...b!, log: log('2026-12-09', '21:00', { takenAt: null, skipped: true }) }, now)).toBe('skipped')
  })
  it('programa 7 días, solo el futuro y sin las ya marcadas', () => {
    const list = doseReminders(at('2026-12-09', '12:00'), [med()], [log('2026-12-10', '08:00')])
    // 7 días × 2 − la de las 8 de hoy (pasada) − la marcada de mañana.
    expect(list).toHaveLength(12)
    expect(hm(list[0]!.at)).toBe('09 21:00')
    expect(hm(list.at(-1)!.at)).toBe('15 21:00')
    expect(list[0]).toMatchObject({
      title: '💊 Toca tomar: Ibuprofeno',
      body: '1 comprimido',
      actionTypeId: 'dosis',
      extra: { kind: 'dose', medicationId: 'm1', date: '2026-12-09', time: '21:00' },
    })
  })
  it('respeta los días de la semana', () => {
    const list = doseReminders(at('2026-12-09', '00:00'), [med({ days: [1], times: ['08:00'] })], [])
    expect(list.map((r) => r.extra.date)).toEqual(['2026-12-14'])
  })
  it('límite de cantidad: se quedan las más próximas', () => {
    const many = Array.from({ length: 40 }, (_, i) => med({ id: `m${i}`, times: ['08:00', '14:00', '21:00'] }))
    const list = doseReminders(at('2026-12-09', '00:00'), many, [])
    expect(list).toHaveLength(DOSE_LIMIT)
    expect(list.length + WATER_LIMIT).toBeLessThan(500)
    expect(list[0]!.at.getTime()).toBeLessThan(list.at(-1)!.at.getTime())
  })
  it('ids estables, distintos y separados de los del agua', () => {
    const ids = doseReminders(at('2026-12-09', '00:00'), [med(), med({ id: 'm2' })], []).map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every((id) => id >= ID_RANGES.meds[0] && id < ID_RANGES.meds[1] && id <= 2_147_483_647)).toBe(true)
    expect(ids[0]).toBe(doseNotificationId(doseId('m1', '2026-12-09', '08:00')))
  })
})

const dental = (over: Partial<Medication> = {}): Medication =>
  med({
    id: 'd1',
    name: 'Retenedor',
    dose: '',
    kind: 'dental',
    shape: 'retainer',
    times: ['08:00', '23:00'],
    timeActions: { '08:00': 'remove', '23:00': 'put' },
    ...over,
  })
const change = { everyDays: 14, since: '2026-12-22', current: 5, total: 20 }

describe('aparato dental', () => {
  it('avisos de ponérselo y quitárselo con el botón "Hecho"', () => {
    const list = doseReminders(at('2026-12-09', '00:00'), [dental()], [])
    expect(list.slice(0, 2).map((r) => r.title)).toEqual(['🦷 Quítate el aparato', '🦷 Ponte el aparato'])
    expect(list[0]).toMatchObject({ body: 'Retenedor', actionTypeId: 'aparato', extra: { kind: 'dose', medicationId: 'd1' } })
  })
  it('sin acción guardada es ponérselo', () => {
    const [first] = doseReminders(at('2026-12-09', '00:00'), [dental({ timeActions: undefined })], [])
    expect(first!.title).toBe('🦷 Ponte el aparato')
  })
  it('próximo cambio de férula, cruzando mes y año', () => {
    expect(nextAlignerChange(change)).toBe('2027-01-05')
    expect(nextAlignerChange({ everyDays: 7, since: '2027-02-25' })).toBe('2027-03-04')
  })
  it('avisa a las 09:00 del día que toque, y no si ya pasó', () => {
    const list = alignerReminders(at('2026-12-29', '12:00'), [dental({ alignerChange: change })])
    expect(list).toHaveLength(1)
    expect(hm(list[0]!.at)).toBe('05 09:00')
    expect(list[0]).toMatchObject({ title: '🦷 Toca cambiar a la férula 6', extra: { kind: 'aligner', medicationId: 'd1' } })
    expect(alignerReminders(at('2027-01-05', '09:00'), [dental({ alignerChange: change })])).toEqual([])
    const unnumbered = dental({ alignerChange: { everyDays: 14, since: '2026-12-22' } })
    expect(alignerReminders(at('2026-12-29', '12:00'), [unnumbered])[0]!.title).toBe('🦷 Toca cambiar de férula')
  })
  it('ni con la última férula, ni en pausa, ni en una medicación', () => {
    const now = at('2026-12-29', '12:00')
    const last = { ...change, current: 20 }
    expect(isLastAligner(last)).toBe(true)
    expect(advanceAligner(last, '2026-12-29')).toEqual(last)
    expect(
      alignerReminders(now, [
        dental({ alignerChange: last }),
        dental({ alignerChange: change, active: false }),
        dental({ alignerChange: change, kind: undefined }),
        dental(),
      ]),
    ).toEqual([])
  })
  it('avanzar pone la fecha de hoy y el número siguiente', () => {
    expect(advanceAligner(change, '2027-01-07')).toEqual({ ...change, since: '2027-01-07', current: 6 })
    expect(advanceAligner({ everyDays: 10, since: '2026-12-01' }, '2026-12-12').current).toBeUndefined()
  })
  it('resumen de la tarjeta', () => {
    const on = (day: string) => alignerSummary(change, day)
    expect(on('2027-01-02')).toBe('Férula 5 de 20 · cambio en 3 días')
    expect(on('2027-01-04')).toBe('Férula 5 de 20 · cambio mañana')
    expect(on('2027-01-05')).toBe('Férula 5 de 20 · hoy toca cambiar')
    expect(on('2027-01-06')).toBe('Férula 5 de 20 · cambio pendiente desde hace 1 día')
    expect(alignerSummary({ ...change, current: 20 }, '2027-01-06')).toBe('Férula 20 de 20 · es la última')
  })
  it('rango de ids propio, límite de cantidad y por debajo de las 500 alarmas', () => {
    const many = Array.from({ length: 30 }, (_, i) => dental({ id: `d${i}`, alignerChange: change }))
    const list = alignerReminders(at('2026-12-29', '00:00'), many)
    expect(list).toHaveLength(ALIGNER_LIMIT)
    expect(list.every((r) => r.id >= ID_RANGES.aligner[0] && r.id < ID_RANGES.aligner[1])).toBe(true)
    expect(ID_RANGES.meds[1]).toBeLessThanOrEqual(ID_RANGES.aligner[0])
    expect(ID_RANGES.aligner[1]).toBeLessThanOrEqual(2_147_483_647)
    expect(list.every((r) => r.id === alignerNotificationId(r.extra.medicationId!))).toBe(true)
    expect(DOSE_LIMIT + WATER_LIMIT + ALIGNER_LIMIT).toBeLessThan(500)
  })
})
