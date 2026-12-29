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

  it('sale de la app en Inicio, aunque haya historial', () => {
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

  it('desde el calendario vuelve atrás, no sale', () => {
    const { exit, back } = stubWindow('#/calendario?m=2026-11', 2)
    expect(back).toHaveBeenCalled()
    expect(exit).not.toHaveBeenCalled()
  })

  it('privacidad abierta por Health Connect (sin historial) se cierra', () => {
    const { exit, replace } = stubWindow('#/privacidad')
    expect(exit).toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('sin historial, va a Inicio', () => {
    const { exit, back, replace } = stubWindow('#/progreso', 0)
    expect(replace).toHaveBeenCalledWith('#/')
    expect(back).not.toHaveBeenCalled()
    expect(exit).not.toHaveBeenCalled()
  })
})
