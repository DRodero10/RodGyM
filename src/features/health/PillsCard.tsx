import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../../data/db'
import type { Medication } from '../../data/types'
import { todayStr } from '../../lib/dates'
import {
  advanceAligner,
  alignerNotificationId,
  alignerSummary,
  DENTAL_TEXT,
  dentalAction,
  doseNotificationId,
  doseStatus,
  dosesOn,
  isDental,
  isLastAligner,
  type Dose,
  type DoseStatus,
} from '../../lib/reminders'
import { runSafe } from '../../lib/runSafe'
import { dismissDelivered } from '../../notifications'
import { dismissToast, toast } from '../../ui/toastStore'
import { Card } from '../../ui/Card'
import { CardTitle } from '../../ui/CardTitle'
import { CapsuleIcon } from '../../ui/icons'
import { Button } from '../routine/controls'
import { changeAligner, setDoseTaken } from './healthRepo'
import { useNow } from './hooks'
import { MedicationSheet } from './MedicationSheet'
import { PillIcon } from './PillIcon'
import { Sheet } from './Sheet'

const statusText: Record<DoseStatus, string> = {
  taken: 'Tomada',
  skipped: 'Saltada',
  late: 'Sin tomar',
  pending: 'Pendiente',
}

const dentalStatusText: Record<DoseStatus, string> = {
  taken: 'Hecho',
  skipped: 'Saltado',
  late: 'Sin hacer',
  pending: 'Pendiente',
}

function AlignerRow({ medication, today, named }: { medication: Medication; today: string; named: boolean }) {
  const change = medication.alignerChange!
  const advance = () =>
    void runSafe(async () => {
      await changeAligner(db, medication.id, advanceAligner(change, today))
      await dismissDelivered(alignerNotificationId(medication.id))
      const id = toast('Férula cambiada', {
        action: {
          label: 'Deshacer',
          onClick: () => void runSafe(() => changeAligner(db, medication.id, change), 'No se pudo deshacer'),
        },
      })
      // Los avisos con botón no se cierran solos.
      setTimeout(() => dismissToast(id), 8000)
    }, 'No se pudo guardar el cambio')

  return (
    <div className="flex items-center justify-between gap-2">
      <p className="min-w-0 text-xs text-muted [overflow-wrap:anywhere]">
        {named && <span className="font-semibold">{medication.name}: </span>}
        {alignerSummary(change, today)}
      </p>
      {!isLastAligner(change) && change.since !== today && (
        <Button className="shrink-0 px-3! text-xs!" aria-label={`Ya la he cambiado (${medication.name})`} onClick={advance}>
          Ya la he cambiado
        </Button>
      )}
    </div>
  )
}

function DoseRow({ dose, now }: { dose: Dose; now: Date }) {
  const { medication, time, date } = dose
  const status = doseStatus(dose, now)
  const taken = status === 'taken'
  const dental = isDental(medication)
  const title = dental ? DENTAL_TEXT[dentalAction(medication, time)] : medication.name
  const label = (dental ? dentalStatusText : statusText)[status]
  const details = dental ? [medication.name, medication.notes] : [medication.dose, medication.notes]
  const toggle = () =>
    void runSafe(async () => {
      await setDoseTaken(db, medication.id, date, time, !taken)
      if (!taken) await dismissDelivered(doseNotificationId(dose.id))
    }, 'No se pudo guardar la toma')

  return (
    <li>
      <button
        type="button"
        aria-pressed={taken}
        aria-label={`${dental ? `${title}, ${medication.name}` : title}, ${time}, ${label}. ${taken ? 'Deshacer' : dental ? 'Marcar como hecho' : 'Marcar como tomada'}`}
        onClick={toggle}
        className={`flex min-h-16 w-full items-center gap-3 rounded-xl border px-2 py-1.5 text-left ${
          status === 'late' ? 'border-danger/50 bg-danger/10' : 'border-line'
        }`}
      >
        <span className="num w-11 shrink-0 text-sm font-semibold">{time}</span>
        <PillIcon shape={medication.shape} color={medication.color} className={`size-11 transition-opacity ${taken ? 'opacity-50' : ''}`} />
        <span className="min-w-0 flex-1">
          <span className={`block font-medium [overflow-wrap:anywhere] ${taken ? 'text-muted line-through' : ''}`}>{title}</span>
          <span className="block text-xs text-muted [overflow-wrap:anywhere]">
            {details.filter(Boolean).join(' · ')}
          </span>
          {status === 'late' && <span className="block text-xs font-semibold text-danger">{label}</span>}
        </span>
        <span
          aria-hidden
          className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 font-bold ${
            taken ? 'animate-pop border-accent bg-accent text-accent-fg' : 'border-line'
          }`}
        >
          {taken ? '✓' : ''}
        </span>
      </button>
    </li>
  )
}

export function PillsCard() {
  const now = useNow()
  const today = todayStr(now)
  const data = useLiveQuery(async () => {
    const [medications, logs] = await Promise.all([db.medications.toArray(), db.medicationDoses.where('date').equals(today).toArray()])
    medications.sort((a, b) => a.name.localeCompare(b.name, 'es'))
    return { medications, logs }
  }, [today])
  // undefined = cerrado, null = nueva.
  const [editing, setEditing] = useState<Medication | null>()
  const [listing, setListing] = useState(false)

  if (!data) return null
  const { medications, logs } = data
  const doses = dosesOn(today, medications, logs)
  const taken = doses.filter((d) => d.log?.takenAt).length
  const aligners = medications.filter((m) => m.active && isDental(m) && m.alignerChange)

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <CardTitle tone="pill" Icon={CapsuleIcon}>
          Medicación
        </CardTitle>
        {doses.length > 0 && (
          <span className="num text-sm text-muted">
            {taken} de {doses.length} hoy
          </span>
        )}
      </div>
      {medications.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-2 text-center">
          <PillIcon shape="capsule" color="green" className="size-16" />
          <p className="text-sm text-muted">Apunta tus pastillas o tu aparato dental y te avisaremos a su hora.</p>
        </div>
      ) : doses.length === 0 ? (
        <p className="text-sm text-muted">Hoy no toca ninguna toma.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {doses.map((d) => (
            <DoseRow key={d.id} dose={d} now={now} />
          ))}
        </ul>
      )}
      {aligners.map((m) => (
        <AlignerRow key={m.id} medication={m} today={today} named={aligners.length > 1} />
      ))}
      <div className="flex gap-2">
        <Button kind={medications.length === 0 ? 'primary' : 'ghost'} className="flex-1" onClick={() => setEditing(null)}>
          Añadir
        </Button>
        {medications.length > 0 && (
          <Button className="shrink-0" onClick={() => setListing(true)}>
            Editar lista
          </Button>
        )}
      </div>
      {listing && (
        <Sheet title="Tu medicación" onClose={() => setListing(false)}>
          <ul className="flex flex-col gap-2">
            {medications.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  aria-label={`Editar ${m.name}`}
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-line px-3 py-2 text-left"
                  onClick={() => {
                    setListing(false)
                    setEditing(m)
                  }}
                >
                  <PillIcon shape={m.shape} color={m.color} className="size-10" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium [overflow-wrap:anywhere]">{m.name}</span>
                    <span className="block text-xs text-muted">{m.active ? m.times.join(' · ') : 'En pausa'}</span>
                  </span>
                  <span aria-hidden className="text-muted">
                    ›
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
      {editing !== undefined && <MedicationSheet medication={editing ?? undefined} onClose={() => setEditing(undefined)} />}
    </Card>
  )
}
