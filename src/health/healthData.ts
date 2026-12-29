/**
 * Pasos y sueño del reloj a través de Health Connect (solo lectura, solo en el APK).
 * En la web todo responde "no disponible". Lo leído no sale del dispositivo.
 */
import { Capacitor } from '@capacitor/core'
import type { DateStr } from '../data/types'
import { addDays, todayStr } from '../lib/dates'
import {
  mergeHistory,
  packHistory,
  sleepByNight,
  stepTotals,
  summarizeNight,
  unpackHistory,
  type History,
  type NightSummary,
} from './history'
import { atHour, lastDates, lastNightSleep, stepsByDay, type DaySteps, type SleepNight, type SleepSample } from './logic'

export const STORE_URL = 'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata'
const CACHE_KEY = 'rodgym:salud'
const ASKED_KEY = 'rodgym:salud-pedido'
const GOAL_KEY = 'rodgym:objetivo-pasos'
const HISTORY_KEY = 'rodgym:salud:historial'
/** Lo más que se enseña (3 meses). */
export const HISTORY_READ_DAYS = 90
/** Lo que Health Connect deja leer sin el permiso de historial (30 días, con margen para la víspera). */
const RECENT_DAYS = 29
export const DEFAULT_GOAL = 8000

export type Availability = 'ok' | 'update' | 'unavailable' | 'web'

export interface Permissions {
  steps: boolean
  sleep: boolean
}

export interface HealthSnapshot {
  /** Día en el que se leyó. */
  date: DateStr
  permissions: Permissions
  days: DaySteps[]
  sleep: SleepNight | null
}

const native = () => Capacitor.isNativePlatform()
// Se devuelve el módulo y no `Health`: el plugin es un Proxy y no debe pasar por una promesa.
const plugin = () => import('@capgo/capacitor-health')

export async function isAvailable(): Promise<Availability> {
  if (!native()) return 'web'
  const { Health } = await plugin()
  const { available, reason } = await Health.isAvailable()
  if (available) return 'ok'
  return /update/i.test(reason ?? '') ? 'update' : 'unavailable'
}

const granted = (authorized: string[]): Permissions => ({
  steps: authorized.includes('steps'),
  sleep: authorized.includes('sleep'),
})

export async function checkPermissions(): Promise<Permissions> {
  if (!native()) return { steps: false, sleep: false }
  const { Health } = await plugin()
  return granted((await Health.checkAuthorization({ read: ['steps', 'sleep'] })).readAuthorized)
}

export async function requestPermissions(): Promise<Permissions> {
  if (!native()) return { steps: false, sleep: false }
  const { Health } = await plugin()
  write(ASKED_KEY, true)
  // El permiso de historial (leer más de 30 días atrás) va en la misma pantalla; el plugin lo
  // omite si la versión de Health Connect no lo tiene.
  return granted(
    (await Health.requestAuthorization({ read: ['steps', 'sleep'], requestHistoryAccess: true })).readAuthorized,
  )
}

export type HistoryAccess = 'granted' | 'denied' | 'unsupported'

export async function historyAccess(): Promise<HistoryAccess> {
  if (!native()) return 'unsupported'
  const { Health } = await plugin()
  const status = await Health.checkAuthorization({ read: ['steps', 'sleep'], requestHistoryAccess: true })
  if (status.historyAccessAuthorized) return 'granted'
  return status.historyAccessAvailable ? 'denied' : 'unsupported'
}

/** Si ya se pidió permiso alguna vez: distingue "sin conectar" de "denegado". */
export const wasAsked = () => read(ASKED_KEY) === true

export async function getStepsLastDays(n: number, now = new Date()): Promise<DaySteps[]> {
  if (!native()) return []
  const dates = lastDates(todayStr(now), n)
  return stepsByDay(await stepSamples(dates[0]!, now), dates)
}

async function stepSamples(from: DateStr, now: Date) {
  const { Health } = await plugin()
  // El agregado de Health Connect no duplica los pasos del móvil y del reloj. Por horas, para
  // repartirlos por día local aunque haya cambio de hora.
  const { samples } = await Health.queryAggregated({
    dataType: 'steps',
    startDate: atHour(from, 0).toISOString(),
    endDate: now.toISOString(),
    bucket: 'hour',
    aggregation: 'sum',
  })
  return samples
}

/** Sesiones de sueño desde la víspera de `from`. */
async function sleepSamples(from: DateStr, now: Date, limit: number): Promise<SleepSample[]> {
  const { Health } = await plugin()
  const { samples } = await Health.readSamples({
    dataType: 'sleep',
    startDate: atHour(addDays(from, -1), 0).toISOString(),
    endDate: now.toISOString(),
    // El plugin lee de antiguo a reciente y corta en `limit`: tiene que sobrar.
    limit,
  })
  return samples
}

export async function getStepsToday(now = new Date()): Promise<number> {
  return (await getStepsLastDays(1, now))[0]?.steps ?? 0
}

export async function getLastNightSleep(now = new Date()): Promise<SleepNight | null> {
  if (!native()) return null
  const today = todayStr(now)
  return lastNightSleep(await sleepSamples(today, now, 100), today)
}

/** Lee lo que haya permiso para leer y lo guarda en la caché. */
export async function readSnapshot(permissions: Permissions, now = new Date()): Promise<HealthSnapshot> {
  const [days, sleep] = await Promise.all([
    permissions.steps ? getStepsLastDays(7, now) : [],
    permissions.sleep ? getLastNightSleep(now) : null,
  ])
  const snapshot = { date: todayStr(now), permissions, days, sleep }
  write(CACHE_KEY, snapshot)
  // Lo que ya se ha leído para Inicio también queda en el historial.
  saveHistory(
    new Map(days.filter((d) => d.steps > 0).map((d) => [d.date, d.steps])),
    new Map(sleep && sleep.minutes > 0 ? [[snapshot.date, summarizeNight(sleep)]] : []),
  )
  return snapshot
}

export const loadHistory = (): History => unpackHistory(read(HISTORY_KEY))

export const clearHistory = () => write(HISTORY_KEY, null)

function saveHistory(steps: Map<DateStr, number>, sleep: Map<DateStr, NightSummary>): History {
  const history = mergeHistory(loadHistory(), steps, sleep)
  write(HISTORY_KEY, packHistory(history))
  return history
}

/** Lee el rango largo; si Health Connect no deja ir tan atrás, se conforma con el último mes. */
async function readRange<T>(today: DateStr, load: (dates: DateStr[]) => Promise<T>): Promise<T> {
  try {
    return await load(lastDates(today, HISTORY_READ_DAYS))
  } catch (error) {
    console.warn('Health Connect:', error)
    return load(lastDates(today, RECENT_DAYS))
  }
}

/** Lee los últimos 3 meses, los fusiona con lo guardado y devuelve el historial completo. */
export async function readHistory(
  permissions: Permissions,
  now = new Date(),
): Promise<{ history: History; failed: boolean }> {
  const today = todayStr(now)
  const [steps, sleep] = await Promise.allSettled([
    permissions.steps
      ? readRange(today, async (dates) => stepTotals(await stepSamples(dates[0]!, now)))
      : new Map<DateStr, number>(),
    permissions.sleep
      ? readRange(today, async (dates) => sleepByNight(await sleepSamples(dates[0]!, now, 2000), dates))
      : new Map<DateStr, NightSummary>(),
  ])
  for (const r of [steps, sleep]) if (r.status === 'rejected') console.warn('Health Connect:', r.reason)
  return {
    history: saveHistory(
      steps.status === 'fulfilled' ? steps.value : new Map(),
      sleep.status === 'fulfilled' ? sleep.value : new Map(),
    ),
    failed: steps.status === 'rejected' || sleep.status === 'rejected',
  }
}

export async function openSettings(): Promise<void> {
  if (!native()) return
  const { Health } = await plugin()
  await Health.openHealthConnectSettings()
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Sin almacenamiento: solo se pierde la caché.
  }
}

/** Último valor leído, para enseñar algo mientras carga. El sueño solo vale el día en que se leyó. */
export function cachedSnapshot(today: DateStr = todayStr()): HealthSnapshot | null {
  const s = read(CACHE_KEY) as HealthSnapshot | null
  if (!s?.permissions || !Array.isArray(s.days)) return null
  return { ...s, sleep: s.date === today ? s.sleep : null }
}

export const clearCache = () => write(CACHE_KEY, null)

export function stepGoal(): number {
  const n = read(GOAL_KEY)
  return typeof n === 'number' && n >= 500 && n <= 100_000 ? n : DEFAULT_GOAL
}

export const saveStepGoal = (goal: number) => write(GOAL_KEY, goal)
