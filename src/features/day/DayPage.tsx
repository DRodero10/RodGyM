import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import type { DateStr, SessionStatus } from '../../data/types'
import { addDays, formatLong, todayStr, weekdayOf } from '../../lib/dates'
import { createResolver, resolveDay } from '../../lib/plan'
import { planPostpone } from '../../lib/postpone'
import { loadPlan } from '../../data/planData'
import { defaultRepsOf } from '../../data/profile'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { Chip, intensityLabel } from '../../ui/Chip'
import { Loading } from '../../ui/Loading'
import { listDayTemplates } from '../routine/routineData'
import { DayActions } from './DayActions'
import { ExerciseCard } from './ExerciseCard'
import { parseNum, rirText } from './dayLogic'
import { busyDates, loadHistory, saveCardio, toggleSessionStatus } from './sessionRepo'

const STATUSES: { value: SessionStatus; label: string }[] = [
  { value: 'done', label: 'Hecho' },
  { value: 'partial', label: 'A medias' },
  { value: 'skipped', label: 'No entrené' },
]

/** Espera tras la última tecla antes de guardar el cardio. */
const CARDIO_DEBOUNCE_MS = 600

function Cardio({ date, templateId, minutes, km }: { date: string; templateId: string; minutes?: number; km?: number }) {
  const [m, setM] = useState(minutes !== undefined ? String(minutes).replace('.', ',') : '')
  const [k, setK] = useState(km !== undefined ? String(km).replace('.', ',') : '')
  const pending = useRef<{ m: string; k: string } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const flush = () => {
    clearTimeout(timer.current)
    const p = pending.current
    if (!p) return
    pending.current = null
    // Un texto a medias o inválido no debe borrar lo guardado.
    if ([p.m, p.k].some((v) => v.trim() !== '' && parseNum(v) === undefined)) return
    void runSafe(() => saveCardio(date, templateId, { minutes: parseNum(p.m), km: parseNum(p.k) }), 'No se pudo guardar el cardio')
  }
  const flushRef = useRef(flush)
  useEffect(() => {
    flushRef.current = flush
  })
  // Al salir de la pantalla (o cerrar la app) se guarda lo pendiente.
  useEffect(() => {
    const now = () => flushRef.current()
    window.addEventListener('pagehide', now)
    return () => {
      window.removeEventListener('pagehide', now)
      now()
    }
  }, [])

  const edit = (next: { m: string; k: string }) => {
    setM(next.m)
    setK(next.k)
    pending.current = next
    clearTimeout(timer.current)
    timer.current = setTimeout(() => flushRef.current(), CARDIO_DEBOUNCE_MS)
  }
  const cls = 'w-full rounded-xl border border-line bg-bg px-2 py-3 text-center text-xl font-semibold outline-none focus:border-accent'
  return (
    <Card>
      <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-accent">Cardio</h3>
      <div className="flex gap-3">
        <label className="flex-1 text-sm text-muted">
          Minutos
          <input inputMode="numeric" value={m} onChange={(e) => edit({ m: e.target.value, k })} onBlur={flush} className={cls} />
        </label>
        <label className="flex-1 text-sm text-muted">
          Kilómetros
          <input inputMode="decimal" value={k} onChange={(e) => edit({ m, k: e.target.value })} onBlur={flush} className={cls} />
        </label>
      </div>
    </Card>
  )
}

async function loadDay(fecha: DateStr) {
  const today = todayStr()
  const [{ plan, startDate }, templates, exercises] = await Promise.all([
    loadPlan(db, today),
    listDayTemplates(db),
    db.exercises.toArray(),
  ])
  const resolved = resolveDay(fecha, plan)
  const template = templates.find((t) => t.id === resolved.dayTemplateId)
  const weekly = plan.mode !== 'sequence'
  // ¿Hay un cambio de entreno en esta fecha? Y qué tocaría sin él.
  const exception = plan.plannedDays.find((p) => p.date === fecha)
  const override = exception?.dayTemplateId
  const overridden =
    override !== undefined &&
    (override === null || templates.some((t) => t.id === override)) &&
    (weekly || !exception?.postponed)
  const base = createResolver({ ...plan, plannedDays: plan.plannedDays.filter((p) => p.date !== fecha) })(fecha).dayTemplateId
  const known = new Set(exercises.map((e) => e.id))
  const tes = template
    ? (await db.templateExercises.where('dayTemplateId').equals(template.id).toArray())
        .filter((t) => known.has(t.exerciseId))
        .sort((a, b) => a.order - b.order)
    : []
  const session = await db.workoutSessions.where('date').equals(fecha).first()
  const logs = session ? await db.setLogs.where('sessionId').equals(session.id).toArray() : []
  const cardio = session ? await db.cardioLogs.where('sessionId').equals(session.id).first() : undefined
  const history = await loadHistory(tes.map((t) => t.exerciseId), fecha)
  const defaultReps = defaultRepsOf(await db.profile.get('me'))
  const postpone =
    weekly && fecha <= today
      ? planPostpone(fecha, today, plan, await busyDates(fecha, addDays(fecha, 7 - weekdayOf(fecha))), startDate)
      : null
  // En orden: un día de gimnasio sin entrenar no se pierde, se corre al siguiente.
  const carried =
    !weekly &&
    !!template &&
    !overridden &&
    (fecha < today ? !session || session.status === 'skipped' : fecha === today && session?.status === 'skipped') &&
    (!startDate || fecha >= startDate)
  const postponedAway = weekly && !!exception?.postponed && override === null
  return {
    fecha, resolved, templates, exercises, template, tes, session, logs, cardio, history,
    defaultReps, weekly, overridden, base, postpone, carried, postponedAway,
  }
}

type DayData = Awaited<ReturnType<typeof loadDay>>

export function DayPage() {
  const { fecha = todayStr() } = useParams()
  const navigate = useNavigate()
  const go = (d: string) => navigate(`/dia/${d}`)

  const data = useLiveQuery(() => loadDay(fecha), [fecha])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [fecha])

  // Al cambiar de día, useLiveQuery conserva un momento los datos del anterior: se siguen
  // pintando atenuados e inertes (no se puede editar con datos viejos) hasta que llegan los nuevos.
  const stale = !!data && data.fecha !== fecha
  const isToday = fecha === todayStr()
  const week = data?.resolved.blockWeekNumber
  // La cabecera no depende de los datos: nunca desaparece al navegar.
  const header = (
    <div className="mb-4 flex items-center gap-3">
      <button type="button" aria-label="Día anterior" onClick={() => go(addDays(fecha, -1))} className="h-14 w-12 shrink-0 rounded-2xl border border-line bg-card text-xl">‹</button>
      <div className="min-w-0 flex-1 text-center">
        <div className="font-bold">{formatLong(fecha)}{isToday ? ' · hoy' : ''}</div>
        {week !== undefined && (
          <div className={`text-sm text-muted ${stale ? 'invisible' : ''}`}>Semana {week} · {data?.resolved.blockWeekLabel}</div>
        )}
      </div>
      <button type="button" aria-label="Día siguiente" onClick={() => go(addDays(fecha, 1))} className="h-14 w-12 shrink-0 rounded-2xl border border-line bg-card text-xl">›</button>
    </div>
  )

  return (
    <div className="pb-8">
      {header}
      {data ? (
        // `animate-none`: la entrada la hacen las tarjetas (stagger), no el contenedor.
        <div
          key={data.fecha}
          inert={stale}
          aria-busy={stale}
          className={`stagger min-w-0 animate-none space-y-4 transition-opacity ${stale ? 'opacity-50' : ''}`}
        >
          <DayContent data={data} />
        </div>
      ) : (
        <Loading />
      )}
    </div>
  )
}

/** Contenido de un día. Trabaja siempre con la fecha de sus datos, no con la de la URL. */
function DayContent({ data }: { data: DayData }) {
  const { fecha, resolved, template, tes, session, logs, cardio, history, exercises } = data
  const isToday = fecha === todayStr()

  if (data.templates.length === 0) {
    return (
      <Card className="text-center">
        <h2 className="text-xl font-bold">Aún no tienes rutina</h2>
        <p className="mt-2 text-muted">Crea tus días de entreno para ver aquí qué toca.</p>
        <Link to="/rutina" className="mt-4 inline-block rounded-xl bg-accent px-5 py-3 font-semibold text-accent-fg">Crear rutina</Link>
      </Card>
    )
  }

  const orphanNotice = session?.dayTemplateId && !data.templates.some((t) => t.id === session.dayTemplateId) && (
    <Card>
      <h3 className="font-bold">Día eliminado</h3>
      <p className="mt-1 text-sm text-muted">
        Este día tiene un entreno de una rutina que ya no existe
        {logs.length > 0 ? ` (${logs.length} ${logs.length === 1 ? 'serie' : 'series'})` : ''}. Se conserva en tu historial.
      </p>
    </Card>
  )

  // Aviso antes de cambiar de entreno si ya hay algo apuntado.
  const loggedName = data.templates.find((t) => t.id === session?.dayTemplateId)?.name
  const recorded =
    logs.length > 0
      ? `Ya has apuntado series${loggedName ? ` de ${loggedName}` : ''}`
      : cardio
        ? 'Ya has apuntado cardio'
        : null
  const actions = (
    <DayActions
      date={fecha}
      templates={data.templates}
      current={template?.id ?? null}
      base={data.base}
      weekly={data.weekly}
      overridden={data.overridden}
      recorded={recorded}
      postpone={data.postpone}
    />
  )

  if (!template) {
    return (
      <>
        {orphanNotice}
        {!orphanNotice && (logs.length > 0 || cardio) && (
          <Card>
            <h3 className="font-bold">Entreno registrado</h3>
            <p className="mt-1 text-sm text-muted">
              Este día tiene un entreno{logs.length > 0 ? ` (${logs.length} ${logs.length === 1 ? 'serie' : 'series'})` : ' de cardio'}. Se conserva en tu historial.
            </p>
          </Card>
        )}
        <Card>
          <h2 className="text-2xl font-bold">Descanso</h2>
          <p className="mt-1 text-muted">{isToday ? 'Hoy no toca entrenar.' : 'Este día es de descanso.'}</p>
          {data.postponedAway && <p className="mt-1 text-sm text-muted">Aplazaste el entreno de este día.</p>}
          <p className="mt-4 text-sm text-muted">¿Quieres entrenar igualmente? Elige qué vas a hacer.</p>
          {actions}
        </Card>
      </>
    )
  }

  // Grupos musculares en el orden de la plantilla.
  const groups: { name: string; items: typeof tes }[] = []
  for (const te of tes) {
    const ex = exercises.find((e) => e.id === te.exerciseId)
    const name = ex?.muscleGroup ?? 'Otros'
    let g = groups.find((x) => x.name === name)
    if (!g) groups.push((g = { name, items: [] }))
    g.items.push(te)
  }
  const rir = rirText(tes)
  const otherSets = logs.filter((l) => !tes.some((te) => te.exerciseId === l.exerciseId)).length

  return (
    <>
      {orphanNotice}
      <Card className="p-5">
        {resolved.intensity && <Chip variant={resolved.intensity} className="px-3 py-1 text-sm font-semibold">{intensityLabel[resolved.intensity]}</Chip>}
        <h2 className="mt-3 max-w-full text-3xl font-bold [overflow-wrap:anywhere]">{template.name}</h2>
        <p className="mt-1 text-muted">{tes.length} {tes.length === 1 ? 'ejercicio' : 'ejercicios'}{rir ? ` · ${rir}` : ''}</p>
        {data.carried && <p className="mt-2 text-sm text-muted">Se ha pasado al próximo día de gimnasio.</p>}
        {actions}
        {otherSets > 0 && (
          <p className="mt-3 text-sm text-muted">
            Además, este día tiene {otherSets} {otherSets === 1 ? 'serie' : 'series'} de otros ejercicios. Se {otherSets === 1 ? 'conserva' : 'conservan'} en tu historial.
          </p>
        )}

        {tes.length === 0 && <p className="mt-4 text-sm text-muted">Este día aún no tiene ejercicios.</p>}
        {groups.map((g) => (
          <section key={g.name} className="mt-5">
            <h3 className="border-b border-line pb-1 text-xs font-bold uppercase tracking-wide text-accent">{g.name}</h3>
            <div className="divide-y divide-line/50">
              {g.items.map((te) => {
                const exercise = exercises.find((e) => e.id === te.exerciseId)
                if (!exercise) return null
                return (
                  <ExerciseCard
                    key={te.id}
                    te={te}
                    exercise={exercise}
                    date={fecha}
                    dayTemplateId={template.id}
                    logs={logs.filter((l) => l.exerciseId === te.exerciseId)}
                    history={history[te.exerciseId]}
                    defaultReps={data.defaultReps}
                  />
                )
              })}
            </div>
          </section>
        ))}
      </Card>

      {template.hasCardio && (
        <Cardio date={fecha} templateId={template.id} minutes={cardio?.minutes} km={cardio?.km} />
      )}

      <Card>
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-muted">Estado del día</h3>
        <div className="grid grid-cols-3 gap-2">
          {STATUSES.map((s) => {
            const current = session?.status === s.value
            const manual = current && !!session?.statusManual
            return (
              <button
                key={s.value}
                type="button"
                aria-pressed={manual}
                aria-current={current || undefined}
                onClick={() => runSafe(() => toggleSessionStatus(fecha, template.id, s.value), 'No se pudo guardar')}
                className={`min-h-11 rounded-xl border px-2 py-3 text-sm font-semibold ${manual ? 'border-accent bg-accent text-accent-fg' : current ? 'border-dashed border-accent text-accent' : 'border-line text-fg'}`}
              >
                {s.label}
              </button>
            )
          })}
        </div>
        {session && (
          <p className="mt-2 text-xs text-muted">
            {session.statusManual ? 'Marcado a mano. Tócalo otra vez para quitarlo.' : 'Calculado con lo que has registrado.'}
          </p>
        )}
      </Card>
    </>
  )
}
