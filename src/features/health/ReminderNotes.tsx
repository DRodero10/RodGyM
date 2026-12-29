import { runSafe } from '../../lib/runSafe'
import { isNative, openExactSettings } from '../../notifications'
import { Button } from '../routine/controls'
import { useInexact } from './hooks'
import { syncReminders } from './reminderSync'

export const DENIED_HELP =
  'Las notificaciones están bloqueadas. Actívalas en Ajustes del teléfono → Aplicaciones → esta app → Notificaciones y vuelve aquí.'

/** Límites de los avisos según dónde se use la app. */
export function ReminderNotes() {
  const inexact = useInexact()
  if (!isNative()) {
    return <p className="text-xs text-muted">En la web solo avisa con la app abierta; en la app de Android avisa aunque esté cerrada.</p>
  }
  if (!inexact) return null
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted">Android puede retrasar los avisos unos minutos. Para que lleguen a su hora, permite las alarmas.</p>
      <Button onClick={() => void runSafe(async () => (await openExactSettings(), await syncReminders()), 'No se pudo abrir')}>
        Permitir avisos puntuales
      </Button>
    </div>
  )
}
