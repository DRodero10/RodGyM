import type { SleepPhase } from '../../health/logic'

export const sleepPhases: { phase: SleepPhase; label: string; color: string }[] = [
  { phase: 'deep', label: 'Profundo', color: 'bg-sleep' },
  { phase: 'rem', label: 'REM', color: 'bg-sleep/65' },
  { phase: 'light', label: 'Ligero', color: 'bg-sleep/35' },
  { phase: 'asleep', label: 'Dormido', color: 'bg-sleep-soft' },
  { phase: 'awake', label: 'Despierto', color: 'bg-muted' },
]

/** Hora local "23:40". */
export const clockOf = (time: string | number) =>
  new Date(time).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
