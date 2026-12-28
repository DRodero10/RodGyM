import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleBack } from './native'

function stubWindow(hash: string, idx?: number) {
  const back = vi.fn()
  const replace = vi.fn()
  vi.stubGlobal('window', {
    location: { hash, replace },
    history: { state: idx === undefined ? null : { idx }, back },
  })
  const exit = vi.fn()
  handleBack(exit)
  return { back, replace, exit }
}

describe('botón atrás de Android', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sale de la app en el calendario, aunque haya historial', () => {
    for (const hash of ['', '#/']) {
      const { exit, back } = stubWindow(hash, 3)
      expect(exit).toHaveBeenCalled()
      expect(back).not.toHaveBeenCalled()
    }
  })

  it('vuelve atrás en otra pantalla con historial', () => {
    const { exit, back } = stubWindow('#/rutina', 1)
    expect(back).toHaveBeenCalled()
    expect(exit).not.toHaveBeenCalled()
  })

  it('sin historial, va al calendario', () => {
    const { exit, back, replace } = stubWindow('#/progreso', 0)
    expect(replace).toHaveBeenCalledWith('#/')
    expect(back).not.toHaveBeenCalled()
    expect(exit).not.toHaveBeenCalled()
  })
})
