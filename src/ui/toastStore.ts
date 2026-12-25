/** Almacén mínimo de avisos, sin React ni DOM. La vista está en `Toast.tsx`. */

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface ToastItem {
  id: number
  message: string
  action?: ToastAction
  /** No se cierra solo aunque no tenga acción. */
  persistent?: boolean
}

export const TOAST_MS = 4000

let items: readonly ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()
const timers = new Map<number, ReturnType<typeof setTimeout>>()

function emit(next: readonly ToastItem[]) {
  items = next
  listeners.forEach((l) => l())
}

export const getToasts = (): readonly ToastItem[] => items

export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export function dismissToast(id: number): void {
  clearTimeout(timers.get(id))
  timers.delete(id)
  emit(items.filter((t) => t.id !== id))
}

/**
 * Muestra un aviso. Se cierra solo a los 4 s, salvo que tenga una acción (hay que poder pulsarla)
 * o sea persistente.
 * Un aviso con el mismo texto que otro visible lo sustituye.
 */
export function toast(message: string, options: { action?: ToastAction; persistent?: boolean } = {}): number {
  for (const t of items) if (t.message === message) dismissToast(t.id)
  const id = nextId++
  emit([...items, { id, message, ...options }])
  if (!options.action && !options.persistent) timers.set(id, setTimeout(() => dismissToast(id), TOAST_MS))
  return id
}
