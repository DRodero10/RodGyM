import { describe, expect, it } from 'vitest'
import { resolveDay, type PlanData } from './plan'

const base: PlanData = {
  weeklySplit: [
    { weekday: 1, dayTemplateId: 'pecho' },
    { weekday: 3, dayTemplateId: 'pierna' },
    { weekday: 7, dayTemplateId: null },
  ],
  plannedDays: [],
  trainingBlocks: [],
}

const block = {
  id: 'b1',
  startDate: '2026-12-07', // lunes
  weeks: [
    { label: 'Base', intensityPattern: { 1: 'heavy', 3: 'light' } },
    { label: 'Sube un poco', intensityPattern: { 1: 'light', 3: 'heavy' } },
  ],
} as const

describe('resolveDay', () => {
  it('split semanal, sin bloque: moderado y sin etiqueta', () => {
    const r = resolveDay('2026-12-09', base) // miércoles
    expect(r.dayTemplateId).toBe('pierna')
    expect(r.intensity).toBe('moderate')
    expect(r.blockWeekLabel).toBeUndefined()
    expect(r.isException).toBe(false)
  })
  it('día sin entrada o con null es descanso', () => {
    expect(resolveDay('2026-12-08', base)).toMatchObject({ dayTemplateId: null, intensity: null })
    expect(resolveDay('2026-12-13', base)).toMatchObject({ dayTemplateId: null, intensity: null })
  })
  it('bloque activo: etiqueta, semana e intensidad del patrón', () => {
    const data = { ...base, trainingBlocks: [{ ...block, weeks: [...block.weeks] }] } as PlanData
    expect(resolveDay('2026-12-07', data)).toMatchObject({
      intensity: 'heavy', blockWeekLabel: 'Base', blockWeekNumber: 1, blockId: 'b1',
    })
    expect(resolveDay('2026-12-09', data).intensity).toBe('light')
    expect(resolveDay('2026-12-14', data)).toMatchObject({ intensity: 'light', blockWeekLabel: 'Sube un poco', blockWeekNumber: 2 })
    expect(resolveDay('2026-12-16', data).intensity).toBe('heavy')
  })
  it('fuera del bloque no hay etiqueta', () => {
    const data = { ...base, trainingBlocks: [{ ...block, weeks: [...block.weeks] }] } as PlanData
    expect(resolveDay('2026-12-06', data).blockWeekLabel).toBeUndefined()
    expect(resolveDay('2026-12-21', data).blockWeekLabel).toBeUndefined()
    expect(resolveDay('2026-12-21', data).intensity).toBe('moderate')
  })
  it('la excepción gana al split y al bloque', () => {
    const data: PlanData = {
      ...base,
      trainingBlocks: [{ ...block, weeks: [...block.weeks] }] as PlanData['trainingBlocks'],
      plannedDays: [
        { date: '2026-12-09', dayTemplateId: 'espalda', intensity: 'heavy' },
        { date: '2026-12-07', dayTemplateId: null },
        { date: '2026-12-10', dayTemplateId: 'abs' },
        { date: '2026-12-14', intensity: 'heavy' }, // solo intensidad: sigue el split
      ],
    }
    expect(resolveDay('2026-12-09', data)).toMatchObject({ dayTemplateId: 'espalda', intensity: 'heavy', isException: true, blockWeekLabel: 'Base' })
    expect(resolveDay('2026-12-07', data)).toMatchObject({ dayTemplateId: null, intensity: null })
    expect(resolveDay('2026-12-10', data)).toMatchObject({ dayTemplateId: 'abs', intensity: 'moderate' })
    expect(resolveDay('2026-12-14', data)).toMatchObject({ dayTemplateId: 'pecho', intensity: 'heavy' })
  })
  it('con dos bloques solapados gana el de startDate más reciente', () => {
    const data: PlanData = {
      ...base,
      trainingBlocks: [
        { id: 'a', startDate: '2026-12-01', weeks: [{ label: 'A1', intensityPattern: {} }, { label: 'A2', intensityPattern: {} }] },
        { id: 'b', startDate: '2026-12-07', weeks: [{ label: 'B1', intensityPattern: {} }] },
      ],
    }
    expect(resolveDay('2026-12-08', data).blockWeekLabel).toBe('B1')
    expect(resolveDay('2026-12-02', data).blockWeekLabel).toBe('A1')
  })
})
