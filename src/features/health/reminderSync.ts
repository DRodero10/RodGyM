/** Mantiene los avisos al día con los datos: al arrancar, al volver a la app y con cada cambio. */
import { liveQuery } from 'dexie'
import { db } from '../../data/db'
import { todayStr } from '../../lib/dates'
import {
  advanceAligner,
  alignerNotificationId,
  alignerReminders,
  DENTAL_ACTION_TYPE,
  doseId,
  doseNotificationId,
  doseReminders,
  waterReminders,
  waterSettings,
  type Reminder,
} from '../../lib/reminders'
import {
  dismissDelivered,
  DOSE_TAKEN_ACTION,
  initNotifications,
  isNative,
  replaceReminders,
  startWebClock,
  webTick,
  type NotificationActionEvent,
} from '../../notifications'
import { toast } from '../../ui/toastStore'
import { addWater, changeAligner, setDoseTaken } from './healthRepo'

async function readData(now: Date) {
  const today = todayStr(now)
  const [profile, todayLogs, last, medications, doses] = await Promise.all([
    db.profile.get('me'),
    db.waterLogs.where('date').equals(today).toArray(),
    db.waterLogs.orderBy('at').last(),
    db.medications.toArray(),
    db.medicationDoses.where('date').aboveOrEqual(today).toArray(),
  ])
  return { profile, todayLogs, last, medications, doses }
}

async function syncOnce(): Promise<void> {
  const now = new Date()
  const { profile, todayLogs, last, medications, doses } = await readData(now)
  await replaceReminders(
    'water',
    waterReminders({
      now,
      settings: waterSettings(profile),
      lastDrink: last ? new Date(last.at) : null,
      todayMl: todayLogs.reduce((sum, l) => sum + l.ml, 0),
    }),
  )
  await replaceReminders('meds', doseReminders(now, medications, doses))
  await replaceReminders('aligner', alignerReminders(now, medications))
}

let ready: Promise<void> = Promise.resolve()
let queue: Promise<void> = Promise.resolve()
let queued = false

/** Reprograma los avisos. Las llamadas se encadenan y las que se acumulan se juntan en una. */
export function syncReminders(): Promise<void> {
  if (queued) return queue
  queued = true
  queue = queue.then(async () => {
    await ready
    queued = false
    try {
      await syncOnce()
    } catch (e) {
      console.warn('No se pudieron programar los avisos', e)
    }
  })
  return queue
}

/** Botón "Tomada" (o "Hecho") de la notificación. */
export async function handleAction({ actionId, extra }: NotificationActionEvent): Promise<void> {
  const { kind, medicationId, date, time } = extra
  if (actionId !== DOSE_TAKEN_ACTION || kind !== 'dose' || !medicationId || !date || !time) return
  try {
    await setDoseTaken(db, medicationId, date, time, true)
    await dismissDelivered(doseNotificationId(doseId(medicationId, date, time)))
  } catch (e) {
    console.warn(e)
    toast('No se pudo marcar la toma')
  }
}

function showInApp(reminder: Reminder): void {
  const { kind, medicationId, date, time } = reminder.extra
  if (kind === 'dose' && medicationId && date && time) {
    toast(`${reminder.title} · ${reminder.body}`, {
      action: {
        label: reminder.actionTypeId === DENTAL_ACTION_TYPE ? 'Hecho' : 'Tomada',
        onClick: () => void setDoseTaken(db, medicationId, date, time, true),
      },
    })
    return
  }
  if (kind === 'aligner' && medicationId) {
    toast(`${reminder.title} · ${reminder.body}`, {
      action: {
        label: 'Ya la he cambiado',
        onClick: () =>
          void (async () => {
            const change = (await db.medications.get(medicationId))?.alignerChange
            if (!change) return
            await changeAligner(db, medicationId, advanceAligner(change, todayStr()))
            await dismissDelivered(alignerNotificationId(medicationId))
          })().catch((e: unknown) => console.warn(e)),
      },
    })
    return
  }
  void db.profile.get('me').then((profile) => {
    const ml = waterSettings(profile).glassMl
    toast(reminder.title, { action: { label: `+${ml} ml`, onClick: () => void addWater(db, ml) } })
  })
}

let started = false

export function setupReminders(): void {
  if (started) return
  started = true
  ready = initNotifications((event) => void handleAction(event)).catch((e: unknown) =>
    console.warn('No se pudieron preparar las notificaciones', e),
  )

  // Cualquier cambio (agua, ajustes, medicación, tomas o una copia importada) reprograma.
  liveQuery(() => readData(new Date())).subscribe({
    next: () => void syncReminders(),
    error: (e) => console.warn(e),
  })

  if (isNative()) {
    void import('@capacitor/app').then(({ App }) => App.addListener('resume', () => void syncReminders()))
  } else {
    let day = todayStr()
    const onTick = () => {
      if (day === todayStr()) return
      day = todayStr()
      void syncReminders()
    }
    startWebClock(showInApp, onTick)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return
      webTick()
      void syncReminders()
    })
  }
}
