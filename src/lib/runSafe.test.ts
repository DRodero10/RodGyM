import { afterEach, describe, expect, it, vi } from 'vitest'
import { dismissToast, getToasts, toast, TOAST_MS } from '../ui/toastStore'
import { createGuard, runSafe } from './runSafe'

afterEach(() => {
  getToasts().forEach((t) => dismissToast(t.id))
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('runSafe', () => {
  it('devuelve true sin avisos si va bien', async () => {
    expect(await runSafe(async () => 1, 'No se pudo borrar')).toBe(true)
    expect(getToasts()).toHaveLength(0)
  })

  it('captura el error y lo muestra en un aviso', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await runSafe(async () => Promise.reject(new Error('disco lleno')), 'No se pudo borrar')).toBe(false)
    expect(getToasts().map((t) => t.message)).toEqual(['No se pudo borrar: disco lleno'])
  })

  it('createGuard ignora la segunda pulsación y libera busy aunque falle', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const states: boolean[] = []
    const run = createGuard((b) => states.push(b))
    let fail!: (e: Error) => void
    const first = run(() => new Promise((_, reject) => (fail = reject)), 'x')
    const second = vi.fn()
    expect(await run(second, 'x')).toBe(false)
    expect(second).not.toHaveBeenCalled()
    fail(new Error('no'))
    await first
    expect(states).toEqual([true, false])
    expect(await run(second, 'x')).toBe(true)
  })

  it('los avisos se cierran solos salvo los que tienen acción', () => {
    vi.useFakeTimers()
    toast('a')
    toast('a')
    toast('nueva versión', { action: { label: 'Actualizar', onClick: () => {} } })
    expect(getToasts()).toHaveLength(2)
    vi.advanceTimersByTime(TOAST_MS)
    expect(getToasts().map((t) => t.message)).toEqual(['nueva versión'])
  })
})
