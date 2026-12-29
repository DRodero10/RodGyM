import { runSafe } from '../../lib/runSafe'
import { isNative, openExactSettings } from '../../notifications'
import { Button } from '../routine/controls'
import { useInexact } from './hooks'
import { syncReminders } from './reminderSync'

export const DENIED_HELP =
  'Las notificaciones están bloqueadas. Actívalas en Ajustes del teléfono → Aplicaciones → esta app → Notificaciones y vuelve aquí.'

/** Límites de los avisos según dónde se use la app. */
export function ReminderNotes({ water = false }: { water?: boolean }) {
  const inexact = useInexact()
  if (!isNative()) {
    return <p className="text-xs text-muted">En la web solo avisa con la app abierta; en la app de Android avisa aunque esté cerrada.</p>
  }
  if (water) return <p className="text-xs text-muted">Los avisos de agua pueden llegar unos minutos tarde.</p>
  // En Android 13 o posterior la app ya tiene las alarmas puntuales (USE_EXACT_ALARM).
  if (!inexact) return null
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted">Android puede retrasar los avisos de las tomas unos minutos. Para que lleguen a su hora, permite las alarmas.</p>
      <Button onClick={() => void runSafe(async () => (await openExactSettings(), await syncReminders()), 'No se pudo abrir')}>
        Permitir avisos puntuales
      </Button>
    </div>
  )
}
