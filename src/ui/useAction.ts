import { useState } from 'react'
import { createGuard } from '../lib/runSafe'

/** Acción de escritura con estado `busy`, sin doble pulsación y con los errores en un aviso. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [run] = useState(() => createGuard(setBusy))
  return { busy, run }
}
