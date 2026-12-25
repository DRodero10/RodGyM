import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RegisterSWOptions } from 'virtual:pwa-register'

const sw = vi.hoisted(() => ({ options: {} as RegisterSWOptions, update: vi.fn() }))
vi.mock('virtual:pwa-register', () => ({
  registerSW: (options: RegisterSWOptions) => {
    sw.options = options
    return sw.update
  },
}))

import { setupPwa } from './pwa'
import { dismissToast, getToasts } from './ui/toastStore'

const messages = () => getToasts().map((t) => t.message)
const press = (label: string) => getToasts().find((t) => t.action?.label === label)!.action!.onClick()

describe('actualización de la PWA', () => {
  let reload: () => void
  let container: EventTarget
  let doc: EventTarget
  let waiting: EventTarget | null

  beforeEach(async () => {
    vi.useFakeTimers()
    for (const t of getToasts()) dismissToast(t.id)
    sw.update.mockClear()
    reload = vi.fn()
    waiting = Object.assign(new EventTarget(), { state: 'installed' })
    const registration = {
      update: () => Promise.resolve(),
      get waiting() {
        return waiting
      },
    }
    container = Object.assign(new EventTarget(), { controller: {}, getRegistration: () => Promise.resolve(registration) })
    doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
    vi.stubGlobal('navigator', { serviceWorker: container })
    vi.stubGlobal('document', doc)
    vi.stubGlobal('window', { location: { reload } })
    setupPwa()
    sw.options.onRegisteredSW!('sw.js', registration as unknown as ServiceWorkerRegistration)
    sw.options.onNeedRefresh!()
    await vi.advanceTimersByTimeAsync(0)
  })

  it('la pestaña que pulsa Actualizar recarga una sola vez', () => {
    press('Actualizar')
    expect(sw.update).toHaveBeenCalled()
    expect(messages()).toContain('Actualizando…')
    container.dispatchEvent(new Event('controllerchange'))
    vi.advanceTimersByTime(20_000)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('las demás pestañas avisan sin recargar', () => {
    sw.options.onNeedReload!()
    container.dispatchEvent(new Event('controllerchange'))
    vi.advanceTimersByTime(20_000)
    expect(reload).not.toHaveBeenCalled()
    expect(messages()).toEqual(['La app se ha actualizado'])
    press('Recargar')
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('si no hay relevo, recarga a los 8 s', () => {
    press('Actualizar')
    vi.advanceTimersByTime(7999)
    expect(reload).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('un aviso cerrado vuelve al regresar a la app', () => {
    dismissToast(getToasts()[0]!.id)
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(messages()).toEqual(['Hay una versión nueva'])
  })
})
