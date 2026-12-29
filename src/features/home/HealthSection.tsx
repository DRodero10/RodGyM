import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { openSettings, saveStepGoal, stepGoal, STORE_URL, type HealthSnapshot } from '../../health/healthData'
import { formatDuration, formatSteps } from '../../health/logic'
import { useHealth } from '../../health/useHealth'
import { weekdayOf } from '../../lib/dates'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { CardTitle } from '../../ui/CardTitle'
import { MoonIcon, StepsIcon } from '../../ui/icons'
import { clockOf, sleepPhases } from '../healthHistory/sleepPhases'

const primary = 'min-h-11 w-full rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg'
const secondary = 'min-h-11 w-full rounded-xl border border-line px-4 text-sm font-medium'
const SYNC_HELP = 'Abre Samsung Health y activa la sincronización con Health Connect (Samsung Health → Ajustes → Health Connect).'

function Notice({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="text-lg">{heading}</h2>
      <div className="mt-2 space-y-3 text-sm text-muted">{children}</div>
      <Link to="/privacidad" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-muted underline">
        Privacidad
      </Link>
    </Card>
  )
}

const settingsButton = (className: string) => (
  <button type="button" className={className} onClick={() => void runSafe(openSettings, 'No se pudo abrir Health Connect')}>
    Abrir Health Connect
  </button>
)

/** Pasos y sueño del reloj. En la web, solo un aviso de que están en la app de Android. */
export function HealthSection() {
  const { state, refresh, connect } = useHealth()

  if (state.kind === 'web') {
    return (
      <Card className="py-3">
        <p className="text-sm text-muted">⌚ Pasos y sueño del reloj: disponible en la app de Android.</p>
      </Card>
    )
  }
  if (state.kind === 'loading') {
    return (
      <Card>
        <p className="text-shimmer text-sm">Leyendo pasos y sueño…</p>
      </Card>
    )
  }
  if (state.kind === 'error') {
    return (
      <Notice heading="Pasos y sueño">
        <p>No se pudo leer Health Connect.</p>
        <button type="button" className={secondary} onClick={() => void refresh()}>
          Reintentar
        </button>
      </Notice>
    )
  }
  if (state.kind === 'unavailable') {
    return (
      <Notice heading="Pasos y sueño">
        <p>
          {state.needsUpdate
            ? 'Health Connect necesita instalarse o actualizarse para leer los datos del reloj.'
            : 'Health Connect no está disponible en este móvil. En Android 13 o anterior hay que instalarlo desde Play Store.'}
        </p>
        <a href={STORE_URL} target="_blank" rel="noreferrer" className={`${primary} flex items-center justify-center`}>
          Abrir en Play Store
        </a>
      </Notice>
    )
  }
  if (state.kind === 'disconnected') {
    return (
      <Notice heading="Pasos y sueño">
        {state.denied ? (
          <>
            <p>
              RodSalud no tiene permiso. Concédelo en Health Connect → Permisos de aplicaciones → RodSalud, y permite Pasos y
              Sueño.
            </p>
            {settingsButton(primary)}
            <button type="button" className={secondary} onClick={() => void connect()}>
              Volver a pedir permiso
            </button>
          </>
        ) : (
          <>
            <p>
              RodSalud puede leer los pasos y el sueño que tu reloj guarda a través de Samsung Health. Solo en este móvil: solo
              lee, y nada se envía a ningún servidor.
            </p>
            <button type="button" className={primary} onClick={() => void connect()}>
              Conectar con Health Connect
            </button>
          </>
        )}
      </Notice>
    )
  }

  const { data, failed } = state
  return (
    <>
      <StepsCard data={data} onConnect={connect} />
      <SleepCard data={data} onConnect={connect} />
      {failed && <p className="text-sm text-muted">No se pudo actualizar: se muestra lo último leído.</p>}
    </>
  )
}

/** Tarjeta que abre el historial al tocarla: el enlace la cubre y los controles van por encima. */
function HistoryCard({ to, label, title, children }: { to: string; label: string; title: ReactNode; children: ReactNode }) {
  return (
    <Card className="relative">
      <Link to={to} aria-label={label} className="absolute inset-0 rounded-2xl active:bg-fg/5" />
      <div className="flex items-center justify-between gap-2">
        {title}
        <span aria-hidden className="text-2xl leading-none text-muted">
          ›
        </span>
      </div>
      {children}
    </Card>
  )
}

function Missing({ what, onConnect }: { what: string; onConnect: () => Promise<void> }) {
  return (
    <div className="relative mt-2 space-y-2">
      <p className="text-sm text-muted">Falta el permiso para leer {what}.</p>
      <button type="button" className={secondary} onClick={() => void onConnect()}>
        Conceder permiso
      </button>
      {settingsButton(secondary)}
    </div>
  )
}

function Ring({ value }: { value: number }) {
  const r = 34
  const c = 2 * Math.PI * r
  const done = Math.min(1, value)
  return (
    <div className="relative size-20 shrink-0">
      <svg viewBox="0 0 80 80" className="size-full -rotate-90" aria-hidden>
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="8" className="text-track" />
        {done > 0 && (
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${c * done} ${c}`}
            className="text-accent"
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold">{Math.round(value * 100)}%</span>
    </div>
  )
}

function StepsCard({ data, onConnect }: { data: HealthSnapshot; onConnect: () => Promise<void> }) {
  const [goal, setGoal] = useState(stepGoal)
  const [draft, setDraft] = useState<string | null>(null)
  // La caché puede ser de otro día: hoy solo cuenta si se leyó hoy.
  const today = data.days.find((d) => d.date === data.date)?.steps ?? 0
  const max = Math.max(goal, ...data.days.map((d) => d.steps))
  const empty = data.days.every((d) => d.steps === 0)
  const parsed = Number(draft)
  const valid = Number.isInteger(parsed) && parsed >= 500 && parsed <= 100_000

  return (
    <HistoryCard
      to="/pasos"
      label="Ver historial de pasos"
      title={
        <CardTitle tone="accent" Icon={StepsIcon}>
          Pasos
        </CardTitle>
      }
    >
      {!data.permissions.steps ? (
        <Missing what="los pasos" onConnect={onConnect} />
      ) : (
        <>
          <div className="mt-2 flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-4xl font-bold leading-none">{formatSteps(today)}</p>
              <button
                type="button"
                className="relative mt-1 min-h-11 text-left text-sm text-muted underline"
                onClick={() => setDraft(draft === null ? String(goal) : null)}
              >
                Objetivo: {formatSteps(goal)}
              </button>
            </div>
            <Ring value={today / goal} />
          </div>
          {draft !== null && (
            <form
              className="relative mb-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (!valid) return
                saveStepGoal(parsed)
                setGoal(parsed)
                setDraft(null)
              }}
            >
              <input
                aria-label="Objetivo de pasos al día"
                inputMode="numeric"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3"
              />
              <button type="submit" disabled={!valid} className="min-h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg disabled:opacity-40">
                Guardar
              </button>
            </form>
          )}
          <ul aria-label="Pasos de los últimos 7 días" className="mt-2 flex gap-1.5">
            {data.days.map((d) => (
              <li key={d.date} className="flex min-w-0 flex-1 flex-col items-center gap-1" aria-label={`${d.date}: ${d.steps} pasos`}>
                <div className="flex h-14 w-full items-end overflow-hidden rounded-md bg-track/60">
                  <div
                    className={`w-full rounded-md ${d.steps >= goal ? 'bg-accent' : 'bg-accent/45'}`}
                    style={{ height: `${(d.steps / max) * 100}%` }}
                  />
                </div>
                <span aria-hidden className="text-[11px] text-muted">{'LMXJVSD'[weekdayOf(d.date) - 1]}</span>
              </li>
            ))}
          </ul>
          {empty && <p className="mt-3 text-sm text-muted">Aún no hay datos. {SYNC_HELP}</p>}
        </>
      )}
    </HistoryCard>
  )
}

function SleepCard({ data, onConnect }: { data: HealthSnapshot; onConnect: () => Promise<void> }) {
  const night = data.sleep
  const present = sleepPhases
    .map((p) => ({ ...p, minutes: night?.stages.filter((s) => s.phase === p.phase).reduce((n, s) => n + s.minutes, 0) ?? 0 }))
    .filter((p) => p.minutes > 0)

  return (
    <HistoryCard
      to="/sueno"
      label="Ver historial de sueño"
      title={
        <CardTitle tone="sleep" Icon={MoonIcon}>
          Sueño
        </CardTitle>
      }
    >
      {!data.permissions.sleep ? (
        <Missing what="el sueño" onConnect={onConnect} />
      ) : !night ? (
        <p className="mt-2 text-sm text-muted">Sin datos de anoche. {SYNC_HELP}</p>
      ) : (
        <>
          <p className="mt-2 text-4xl font-bold leading-none">{formatDuration(night.minutes)}</p>
          <p className="mt-2 text-sm text-muted">
            {clockOf(night.start)} – {clockOf(night.end)}
          </p>
          {present.length > 0 && (
            <>
              {/* Las fases en orden, de acostarse a levantarse. */}
              <div aria-hidden className="mt-3 flex h-3 overflow-hidden rounded-full bg-sleep-soft/50">
                {night.stages.map((s, i) => (
                  <span key={i} className={sleepPhases.find((p) => p.phase === s.phase)!.color} style={{ flex: `${s.minutes} 1 0` }} />
                ))}
              </div>
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                {present.map((p) => (
                  <li key={p.phase} className="flex items-center gap-1.5">
                    <span aria-hidden className={`size-2.5 rounded-full ${p.color}`} />
                    {p.label} {formatDuration(p.minutes)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </HistoryCard>
  )
}
