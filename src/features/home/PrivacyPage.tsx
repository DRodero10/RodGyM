import { Capacitor } from '@capacitor/core'
import { useNavigate } from 'react-router'
import { openSettings } from '../../health/healthData'
import { runSafe } from '../../lib/runSafe'
import { handleBack } from '../../native'
import { Card } from '../../ui/Card'

/** Qué se hace con los datos de salud. Health Connect la abre desde su pantalla de permisos. */
export function PrivacyPage() {
  const navigate = useNavigate()
  const native = Capacitor.isNativePlatform()
  // Sin historial: en Android se cierra esta pantalla (vuelve a Health Connect); en la web, a Inicio.
  const back = () =>
    handleBack(() => {
      if (native) void import('@capacitor/app').then(({ App }) => App.exitApp())
      else void navigate('/')
    })

  return (
    <main className="mx-auto w-full max-w-120 space-y-4 px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <button type="button" onClick={back} className="min-h-11 rounded-xl border border-line px-4 text-sm font-medium">
        ‹ Volver
      </button>
      <h1 className="text-2xl">Privacidad</h1>
      <Card>
        <h2 className="text-lg">Qué datos lee</h2>
        <p className="mt-2 text-sm text-muted">
          Solo si tú lo permites, y solo en la app de Android, RodSalud lee de Health Connect tus <strong>pasos</strong> y tu{' '}
          <strong>sueño</strong> (hora, duración y fases) para enseñártelos en Inicio. No escribe ni modifica nada en Health
          Connect.
        </p>
      </Card>
      <Card>
        <h2 className="text-lg">Dónde quedan</h2>
        <p className="mt-2 text-sm text-muted">
          No salen del móvil: RodSalud no tiene servidor ni cuentas, no envía estos datos a nadie y no los usa para publicidad.
          Guarda en el móvil la última lectura para mostrarla mientras carga. Si tienes activada la copia de seguridad de
          Android, los datos de la app pueden incluirse en la copia de tu cuenta de Google.
        </p>
      </Card>
      <Card>
        <h2 className="text-lg">Cómo retirar el permiso</h2>
        <p className="mt-2 text-sm text-muted">
          Abre Health Connect → Permisos de aplicaciones → RodSalud y desactiva los permisos. La app borra entonces la última
          lectura la próxima vez que abras Inicio. También se borra todo al desinstalar RodSalud.
        </p>
        {native && (
          <button
            type="button"
            className="mt-3 min-h-11 w-full rounded-xl border border-line px-4 text-sm font-medium"
            onClick={() => void runSafe(openSettings, 'No se pudo abrir Health Connect')}
          >
            Abrir Health Connect
          </button>
        )}
      </Card>
    </main>
  )
}
