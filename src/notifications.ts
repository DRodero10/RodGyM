/**
 * Capa única sobre las notificaciones locales. En la app Android usa @capacitor/local-notifications;
 * en la web, avisos dentro de la app mientras está abierta. No devolver `LocalNotifications` desde
 * una promesa: el proxy del plugin parece "thenable".
 */
import { Capacitor } from '@capacitor/core'
import { DENTAL_ACTION_TYPE, DOSE_ACTION_TYPE, ID_RANGES, type Reminder, type ReminderGroup } from './lib/reminders'

export const CHANNEL_ID = 'recordatorios'
export const DOSE_TAKEN_ACTION = 'tomada'
/** La web no enseña un aviso que se quedó atrás más de esto (equipo dormido). */
const WEB_GRACE_MS = 30 * 60_000
const WEB_TICK_MS = 15_000

export type Permission = 'granted' | 'denied' | 'prompt'

export const isNative = (): boolean => Capacitor.isNativePlatform()

const load = () => import('@capacitor/local-notifications')

const toPermission = (display: string): Permission =>
  display === 'granted' || display === 'denied' ? display : 'prompt'

export async function checkPermission(): Promise<Permission> {
  if (!isNative()) return 'granted'
  const { LocalNotifications } = await load()
  return toPermission((await LocalNotifications.checkPermissions()).display)
}

/** Pide el permiso de notificaciones (Android 13+). En la web no hace falta. */
export async function requestPermission(): Promise<Permission> {
  if (!isNative()) return 'granted'
  const { LocalNotifications } = await load()
  return toPermission((await LocalNotifications.requestPermissions()).display)
}

/** Si Android deja programar alarmas puntuales. Sin ese permiso los avisos pueden retrasarse. */
export async function canScheduleExact(): Promise<boolean> {
  if (!isNative()) return true
  const { LocalNotifications } = await load()
  try {
    return (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted'
  } catch {
    return false
  }
}

/** Abre el ajuste "Alarmas y recordatorios" del sistema. */
export async function openExactSettings(): Promise<void> {
  if (!isNative()) return
  const { LocalNotifications } = await load()
  await LocalNotifications.changeExactNotificationSetting()
}

export interface NotificationActionEvent {
  actionId: string
  extra: Record<string, string>
}

/** Canal, botones "Tomada" y "Hecho" y listener de acciones. */
export async function initNotifications(onAction: (event: NotificationActionEvent) => void): Promise<void> {
  if (!isNative()) return
  const { LocalNotifications } = await load()
  // El evento queda retenido en nativo: si el botón abrió la app cerrada, llega al registrar esto.
  await LocalNotifications.addListener('localNotificationActionPerformed', ({ actionId, notification }) =>
    onAction({ actionId, extra: (notification?.extra ?? {}) as Record<string, string> }),
  )
  await LocalNotifications.createChannel({
    id: CHANNEL_ID,
    name: 'Recordatorios',
    description: 'Agua, medicación y aparato dental',
    importance: 4,
    // Privado: el nombre de la medicación no se ve con el móvil bloqueado.
    visibility: 0,
    vibration: true,
  })
  await LocalNotifications.registerActionTypes({
    types: [
      { id: DOSE_ACTION_TYPE, actions: [{ id: DOSE_TAKEN_ACTION, title: 'Tomada', foreground: true }] },
      { id: DENTAL_ACTION_TYPE, actions: [{ id: DOSE_TAKEN_ACTION, title: 'Hecho', foreground: true }] },
    ],
  })
}

const inGroup = (id: number, group: ReminderGroup) => id >= ID_RANGES[group][0] && id < ID_RANGES[group][1]

/** Sustituye todos los avisos pendientes de un grupo (nativo). */
async function replaceNative(group: ReminderGroup, reminders: readonly Reminder[]): Promise<void> {
  const { LocalNotifications } = await load()
  const pending = (await LocalNotifications.getPending()).notifications.filter((n) => inGroup(n.id, group))
  if (pending.length > 0) await LocalNotifications.cancel({ notifications: pending.map((n) => ({ id: n.id })) })
  if (reminders.length === 0) return
  // Sin permiso no se programa: `schedule` lo pediría por su cuenta, sin que nadie lo haya tocado.
  if ((await checkPermission()) !== 'granted') return
  // Las tomas y el aparato dental van a su hora exacta; el agua puede llegar unos minutos tarde y gasta menos.
  // Pedir puntualidad sin permiso abriría los ajustes del sistema en cada reprogramación.
  const exact = group !== 'water' && (await canScheduleExact())
  await LocalNotifications.schedule({
    notifications: reminders.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      channelId: CHANNEL_ID,
      actionTypeId: r.actionTypeId,
      extra: r.extra,
      isExactNotification: exact,
      schedule: { at: r.at, allowWhileIdle: true },
    })),
  })
}

/** Quita de la barra un aviso ya mostrado (p. ej. la toma se marcó desde la app). */
export async function dismissDelivered(id: number): Promise<void> {
  if (!isNative()) return
  const { LocalNotifications } = await load()
  await LocalNotifications.removeDeliveredNotificationsById({ ids: [id] })
}

const webQueue: Record<ReminderGroup, Reminder[]> = { water: [], meds: [], aligner: [] }
let webShow: (reminder: Reminder) => void = () => {}

/** Muestra los avisos web cuya hora ya llegó. */
export function webTick(now = Date.now()): void {
  for (const group of Object.keys(webQueue) as ReminderGroup[]) {
    const due = webQueue[group].filter((r) => r.at.getTime() <= now)
    if (due.length === 0) continue
    webQueue[group] = webQueue[group].filter((r) => r.at.getTime() > now)
    for (const r of due) if (now - r.at.getTime() <= WEB_GRACE_MS) webShow(r)
  }
}

/** Arranca el reloj de la web. `onTick` corre en cada vuelta, después de mostrar lo pendiente. */
export function startWebClock(show: (reminder: Reminder) => void, onTick: () => void): () => void {
  webShow = show
  const timer = setInterval(() => {
    webTick()
    onTick()
  }, WEB_TICK_MS)
  return () => clearInterval(timer)
}

export async function replaceReminders(group: ReminderGroup, reminders: readonly Reminder[]): Promise<void> {
  if (isNative()) return replaceNative(group, reminders)
  webQueue[group] = [...reminders]
}
