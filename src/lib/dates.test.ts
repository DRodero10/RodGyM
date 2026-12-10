import { describe, expect, it } from 'vitest'
import { addDays, daysInMonth, diffDays, formatLong, monthDays, monthName, todayStr, weekdayOf } from './dates'

describe('dates', () => {
  it('todayStr usa la fecha local', () => {
    expect(todayStr(new Date(2026, 11, 9, 23, 59))).toBe('2026-12-09')
    expect(todayStr(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01')
  })
  it('daysInMonth y monthDays', () => {
    expect(daysInMonth(2026, 12)).toBe(31)
    expect(daysInMonth(2024, 2)).toBe(29)
    expect(daysInMonth(2026, 2)).toBe(28)
    const d = monthDays(2026, 2)
    expect(d).toHaveLength(28)
    expect(d[0]).toBe('2026-02-01')
    expect(d[27]).toBe('2026-02-28')
  })
  it('weekdayOf: 1 = lunes, 7 = domingo', () => {
    expect(weekdayOf('2026-12-07')).toBe(1)
    expect(weekdayOf('2026-12-09')).toBe(3)
    expect(weekdayOf('2026-12-13')).toBe(7)
  })
  it('addDays cruza meses y años', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
  })
  it('diffDays', () => {
    expect(diffDays('2026-12-01', '2026-12-10')).toBe(9)
    expect(diffDays('2026-12-10', '2026-12-01')).toBe(-9)
  })
  it('formatLong y monthName', () => {
    expect(formatLong('2026-12-09')).toBe('Miércoles 9 de diciembre')
    expect(formatLong('2026-12-13')).toBe('Domingo 13 de diciembre')
    expect(monthName(2026, 12)).toBe('Diciembre 2026')
  })
})
