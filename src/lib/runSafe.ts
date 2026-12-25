import { toast } from '../ui/toastStore'

/**
 * Ejecuta una acción y, si falla, muestra "<failMessage>: <motivo>" en un aviso.
 * Nunca rechaza: devuelve true si fue bien.
 */
export async function runSafe(action: () => unknown, failMessage: string): Promise<boolean> {
  try {
    await action()
    return true
  } catch (e) {
    console.warn(e)
    toast(`${failMessage}: ${e instanceof Error ? e.message : String(e)}`)
    return false
  }
}

/** Como `runSafe`, pero ignora las llamadas mientras la anterior no haya terminado. */
export function createGuard(onBusy: (busy: boolean) => void = () => {}) {
  let busy = false
  return async (action: () => unknown, failMessage: string): Promise<boolean> => {
    if (busy) return false
    busy = true
    onBusy(true)
    try {
      return await runSafe(action, failMessage)
    } finally {
      busy = false
      onBusy(false)
    }
  }
}
