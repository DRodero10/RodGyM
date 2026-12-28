import { describe, expect, it } from 'vitest'
import { initialReps, stepReps } from './dayLogic'

describe('initialReps', () => {
  const te = { repsMin: 6, repsMax: 8 }
  it('por repeticiones manda el ajuste, no la última vez ni la rutina', () => {
    expect(initialReps('reps', te, 12, 7)).toBe(12)
    expect(initialReps('reps', te, 10, undefined)).toBe(10)
  })
  it('por tiempo usa el objetivo de la rutina', () => {
    expect(initialReps('seconds', { repsMin: 30, repsMax: 45 }, 10, 20)).toBe(45)
    expect(initialReps('seconds', { repsMin: 30, repsMax: 0 }, 10, 20)).toBe(30)
  })
  it('por tiempo sin objetivo usa la última vez, o queda vacío', () => {
    expect(initialReps('seconds', { repsMin: 0, repsMax: 0 }, 10, 20)).toBe(20)
    expect(initialReps('seconds', { repsMin: 0, repsMax: 0 }, 10, undefined)).toBeUndefined()
  })
})

describe('stepReps', () => {
  it('±1 repetición entre 1 y 100', () => {
    expect(stepReps(10, 1, 'reps')).toBe(11)
    expect(stepReps(10, -1, 'reps')).toBe(9)
    expect(stepReps(1, -1, 'reps')).toBe(1)
    expect(stepReps(100, 1, 'reps')).toBe(100)
    expect(stepReps(undefined, -1, 'reps')).toBe(1)
  })
  it('±5 segundos con mínimo 5 y sin máximo', () => {
    expect(stepReps(30, 1, 'seconds')).toBe(35)
    expect(stepReps(30, -1, 'seconds')).toBe(25)
    expect(stepReps(5, -1, 'seconds')).toBe(5)
    expect(stepReps(120, 1, 'seconds')).toBe(125)
    expect(stepReps(undefined, 1, 'seconds')).toBe(5)
  })
  it('un valor escrito fuera de límites no se mueve en sentido contrario', () => {
    expect(stepReps(150, 1, 'reps')).toBe(150)
    expect(stepReps(3, -1, 'seconds')).toBe(3)
  })
})
