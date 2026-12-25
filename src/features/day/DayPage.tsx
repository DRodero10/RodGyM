import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import type { SessionStatus } from '../../data/types'
import { addDays, formatLong, todayStr } from '../../lib/dates'
import { resolveDay } from '../../lib/plan'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { Chip, intensityLabel } from '../../ui/Chip'
import { Loading } from '../../ui/Loading'
import { listDayTemplates } from '../routine/routineData'
import { ExerciseCard } from './ExerciseCard'
import { parseNum, rirText } from './dayLogic'
import {
  loadHistory,
  saveCardio,
  setDayException,
  setSessionStatus,
} from './sessionRepo'

const STATUSES: { value: SessionStatus; label: string }[] = [
  { value: 'done', label: 'Hecho' },
  { value: 'partial', label: 'A medias' },
  { value: 'skipped', label: 'No entrené' },
]

function Cardio({ date, templateId, minutes, km }: { date: string; templateId: string; minutes?: number; km?: number }) {
  const [m, setM] = useState(minutes !== undefined ? String(minutes) : '')
  const [k, setK] = useState(km !== undefined ? String(km).replace('.', ',') : '')
  const save = () =>
    runSafe(() => saveCardio(date, templateId, { minutes: parseNum(m), km: parseNum(k) }), 'No se pudo guardar el cardio')
  const cls = 'w-full rounded-xl border border-line bg-bg px-2 py-3 text-center text-xl font-semibold outline-none focus:border-accent'
  return (
    <Card>
      <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-accent">Cardio</h3>
      <div className="flex gap-3">
        <label className="flex-1 text-sm text-muted">
          Minutos
          <input inputMode="numeric" value={m} onChange={(e) => setM(e.target.value)} onBlur={save} className={cls} />
        </label>
        <label className="flex-1 text-sm text-muted">
          Kilómetros
          <input inputMode="decimal" value={k} onChange={(e) => setK(e.target.value)} onBlur={save} className={cls} />
        </label>
      </div>
    </Card>
  )
}

export function DayPage() {
  const { fecha = todayStr() } = useParams()
  const navigate = useNavigate()
  const go = (d: string) => navigate(`/dia/${d}`)

  const data = useLiveQuery(async () => {
    const [weeklySplit, plannedDays, trainingBlocks, templates, exercises] = await Promise.all([
      db.weeklySplit.toArray(),
      db.plannedDays.toArray(),
      db.trainingBlocks.toArray(),
      listDayTemplates(db),
      db.exercises.toArray(),
    ])
    const resolved = resolveDay(fecha, { weeklySplit, plannedDays, trainingBlocks, dayTemplates: templates })
    const template = templates.find((t) => t.id === resolved.dayTemplateId)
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
    return { fecha, resolved, templates, exercises, template, tes, session, logs, cardio, history }
  }, [fecha])

  // Al cambiar de día, reinicia el estado local de los componentes hijos (key por fecha).
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [fecha])

  const isToday = fecha === todayStr()
  const header = data && (
    <div className="mb-4 flex items-center gap-3">
      <button type="button" aria-label="Día anterior" onClick={() => go(addDays(fecha, -1))} className="h-14 w-12 shrink-0 rounded-2xl border border-line bg-card text-xl">‹</button>
      <div className="min-w-0 flex-1 text-center">
        <div className="font-bold">{formatLong(fecha)}{isToday ? ' · hoy' : ''}</div>
        {data.resolved.blockWeekNumber !== undefined && (
          <div className="text-sm text-muted">Semana {data.resolved.blockWeekNumber} · {data.resolved.blockWeekLabel}</div>
        )}
      </div>
      <button type="button" aria-label="Día siguiente" onClick={() => go(addDays(fecha, 1))} className="h-14 w-12 shrink-0 rounded-2xl border border-line bg-card text-xl">›</button>
    </div>
  )

  // Al cambiar de día, useLiveQuery conserva un momento los datos del anterior: no se pintan.
  if (!data || data.fecha !== fecha) return <Loading />

  if (data.templates.length === 0) {
    return (
      <div>
        {header}
        <Card className="text-center">
          <h2 className="text-xl font-bold">Aún no tienes rutina</h2>
          <p className="mt-2 text-muted">Crea tus días de entreno para ver aquí qué toca.</p>
          <Link to="/rutina" className="mt-4 inline-block rounded-xl bg-accent px-5 py-3 font-semibold text-accent-fg">Crear rutina</Link>
        </Card>
      </div>
    )
  }

  const { resolved, template, tes, session, logs, cardio, history, exercises } = data

  const orphanNotice = session?.dayTemplateId && !data.templates.some((t) => t.id === session.dayTemplateId) && (
    <Card>
      <h3 className="font-bold">Día eliminado</h3>
      <p className="mt-1 text-sm text-muted">
        Este día tiene un entreno de una rutina que ya no existe
        {logs.length > 0 ? ` (${logs.length} ${logs.length === 1 ? 'serie' : 'series'})` : ''}. Se conserva en tu historial.
      </p>
    </Card>
  )

  if (!template) {
    return (
      <div className="space-y-4">
        {header}
        {orphanNotice}
        <Card>
          <h2 className="text-2xl font-bold">Descanso</h2>
          <p className="mt-1 text-muted">Hoy no toca entrenar.</p>
          <p className="mt-4 text-sm text-muted">¿Quieres entrenar igualmente? Elige un tipo de día:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {data.templates.map((t) => (
              <button key={t.id} type="button" onClick={() => runSafe(() => setDayException(fecha, t.id), 'No se pudo cambiar el día')} className="rounded-full border border-line px-4 py-2 text-sm font-medium">
                {t.name}
              </button>
            ))}
          </div>
        </Card>
      </div>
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

  return (
    <div className="space-y-4 pb-8" key={fecha}>
      {header}
      {orphanNotice}
      <Card className="p-5">
        {resolved.intensity && <Chip variant={resolved.intensity} className="px-3 py-1 text-sm font-semibold">{intensityLabel[resolved.intensity]}</Chip>}
        <h2 className="mt-3 text-3xl font-bold">{template.name}</h2>
        <p className="mt-1 text-muted">{tes.length} {tes.length === 1 ? 'ejercicio' : 'ejercicios'}{rir ? ` · ${rir}` : ''}</p>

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
          {STATUSES.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={session?.status === s.value}
              onClick={() => runSafe(() => setSessionStatus(fecha, template.id, s.value), 'No se pudo guardar')}
              className={`rounded-xl border px-2 py-3 text-sm font-semibold ${session?.status === s.value ? 'border-accent bg-accent text-accent-fg' : 'border-line text-fg'}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </Card>
    </div>
  )
}
