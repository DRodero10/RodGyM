import { useLayoutEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { openSettings } from '../../health/healthData'
import { daysOf, type HistoryDay } from '../../health/history'
import { lastDates } from '../../health/logic'
import { useHistory, type HistoryState } from '../../health/useHistory'
import { todayStr } from '../../lib/dates'
import { runSafe } from '../../lib/runSafe'
import { handleBack } from '../../native'
import { Card } from '../../ui/Card'

const PERIODS = [
  { days: 7, label: '7 días' },
  { days: 30, label: '30 días' },
  { days: 90, label: '3 meses' },
]

const primary = 'min-h-11 w-full rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg'
const secondary = 'min-h-11 w-full rounded-xl border border-line px-4 text-sm font-medium'
const LIMIT_NOTE =
  'Health Connect solo deja leer el último mes antes de dar permiso; a partir de ahora RodSalud guarda cada día.'

export interface PeriodData {
  days: HistoryDay[]
  history: HistoryState['history']
  today: string
}

/** Armazón de las pantallas de historial: volver, periodo, permisos y carga. */
export function HistoryScreen({
  title,
  what,
  kind,
  children,
}: {
  title: string
  what: string
  kind: 'steps' | 'sleep'
  children: (data: PeriodData) => ReactNode
}) {
  const navigate = useNavigate()
  const { history, status, permissions, access, failed, refresh, connect } = useHistory()
  const [period, setPeriod] = useState(7)
  const today = todayStr()
  const days = daysOf(history, lastDates(today, period))
  const hasData = Object.values(history).some((d) => d[kind] !== null)
  const missing = permissions !== null && !permissions[kind]

  // La pantalla empieza arriba aunque Inicio estuviera desplazada.
  // Con llaves: en Chrome scrollTo devuelve una promesa y React la tomaría como limpieza.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  return (
    <main className="mx-auto w-full max-w-120 space-y-4 px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <button
        type="button"
        onClick={() => handleBack(() => void navigate('/'))}
        className="min-h-11 rounded-xl border border-line px-4 text-sm font-medium"
      >
        ‹ Volver
      </button>
      <h1 className="text-2xl">{title}</h1>

      {status === 'web' && (
        <Card>
          <p className="text-sm text-muted">El historial de {title.toLowerCase()} del reloj está disponible en la app de Android.</p>
        </Card>
      )}
      {status === 'unavailable' && (
        <Card>
          <p className="text-sm text-muted">Health Connect no está disponible ahora. Revísalo desde Inicio.</p>
        </Card>
      )}
      {missing && (
        <Card className="space-y-2">
          <p className="text-sm text-muted">Falta el permiso para leer {what}.</p>
          <button type="button" className={primary} onClick={() => void connect()}>
            Conectar con Health Connect
          </button>
          <button type="button" className={secondary} onClick={() => void runSafe(openSettings, 'No se pudo abrir Health Connect')}>
            Abrir Health Connect
          </button>
        </Card>
      )}
      {failed && (
        <div className="space-y-2">
          <p className="text-sm text-muted">No se pudo actualizar: se muestra lo guardado.</p>
          <button type="button" className={secondary} onClick={() => void refresh()}>
            Reintentar
          </button>
        </div>
      )}
      {status === 'loading' && (
        <p role="status" className="text-shimmer text-sm">
          Leyendo {what}…
        </p>
      )}

      {/* En la web no hay nada que enseñar; sin permiso o cargando, solo si ya hay días guardados. */}
      {status !== 'web' && (hasData || (status === 'ready' && !missing)) && (
        <>
          <div role="group" aria-label="Periodo" className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-card p-1">
            {PERIODS.map((p) => (
              <button
                key={p.days}
                type="button"
                aria-pressed={period === p.days}
                onClick={() => setPeriod(p.days)}
                className={`min-h-11 rounded-lg text-sm font-semibold ${period === p.days ? 'bg-accent text-accent-fg' : 'text-muted'}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div key={period} className="space-y-4">
            {children({ days, history, today })}
          </div>
        </>
      )}

      {(access === 'denied' || access === 'unsupported') && (
        <div className="space-y-2">
          <p className="text-xs text-muted">{LIMIT_NOTE}</p>
          {access === 'denied' && (
            <button type="button" className={secondary} onClick={() => void connect()}>
              Permitir leer datos anteriores
            </button>
          )}
        </div>
      )}
    </main>
  )
}

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-bg p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold leading-tight">{value}</dd>
      {note && <dd className="text-xs text-muted">{note}</dd>}
    </div>
  )
}
