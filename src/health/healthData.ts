/**
 * Pasos y sueño del reloj a través de Health Connect (solo lectura, solo en el APK).
 * En la web todo responde "no disponible". Lo leído no sale del dispositivo.
 */
import { Capacitor } from '@capacitor/core'
import type { DateStr } from '../data/types'
import { addDays, todayStr } from '../lib/dates'
import { atHour, lastDates, lastNightSleep, stepsByDay, type DaySteps, type SleepNight } from './logic'

export const STORE_URL = 'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata'
const CACHE_KEY = 'rodgym:salud'
const ASKED_KEY = 'rodgym:salud-pedido'
const GOAL_KEY = 'rodgym:objetivo-pasos'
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
  return granted((await Health.requestAuthorization({ read: ['steps', 'sleep'] })).readAuthorized)
}

/** Si ya se pidió permiso alguna vez: distingue "sin conectar" de "denegado". */
export const wasAsked = () => read(ASKED_KEY) === true

export async function getStepsLastDays(n: number, now = new Date()): Promise<DaySteps[]> {
  if (!native()) return []
  const { Health } = await plugin()
  const dates = lastDates(todayStr(now), n)
  // El agregado de Health Connect no duplica los pasos del móvil y del reloj. Por horas, para
  // repartirlos por día local aunque haya cambio de hora.
  const { samples } = await Health.queryAggregated({
    dataType: 'steps',
    startDate: atHour(dates[0]!, 0).toISOString(),
    endDate: now.toISOString(),
    bucket: 'hour',
    aggregation: 'sum',
  })
  return stepsByDay(samples, dates)
}

export async function getStepsToday(now = new Date()): Promise<number> {
  return (await getStepsLastDays(1, now))[0]?.steps ?? 0
}

export async function getLastNightSleep(now = new Date()): Promise<SleepNight | null> {
  if (!native()) return null
  const { Health } = await plugin()
  const today = todayStr(now)
  const { samples } = await Health.readSamples({
    dataType: 'sleep',
    startDate: atHour(addDays(today, -1), 0).toISOString(),
    endDate: now.toISOString(),
    limit: 100,
  })
  return lastNightSleep(samples, today)
}

/** Lee lo que haya permiso para leer y lo guarda en la caché. */
export async function readSnapshot(permissions: Permissions, now = new Date()): Promise<HealthSnapshot> {
  const [days, sleep] = await Promise.all([
    permissions.steps ? getStepsLastDays(7, now) : [],
    permissions.sleep ? getLastNightSleep(now) : null,
  ])
  const snapshot = { date: todayStr(now), permissions, days, sleep }
  write(CACHE_KEY, snapshot)
  return snapshot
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
