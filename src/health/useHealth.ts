import { useCallback, useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import * as health from './healthData'

export type HealthState =
  | { kind: 'web' }
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'unavailable'; needsUpdate: boolean }
  | { kind: 'disconnected'; denied: boolean }
  | { kind: 'connected'; data: health.HealthSnapshot; failed: boolean }

function initialState(): HealthState {
  if (!Capacitor.isNativePlatform()) return { kind: 'web' }
  const data = health.cachedSnapshot()
  return data ? { kind: 'connected', data, failed: false } : { kind: 'loading' }
}

/** Estado de Health Connect. Se relee al montar y al volver a la app. */
export function useHealth() {
  const [state, setState] = useState<HealthState>(initialState)
  /** Solo pinta la lectura más reciente. */
  const run = useRef(0)

  const refresh = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) return
    const id = ++run.current
    const show = (next: HealthState) => id === run.current && setState(next)
    try {
      const availability = await health.isAvailable()
      if (availability !== 'ok') return show({ kind: 'unavailable', needsUpdate: availability === 'update' })
      const permissions = await health.checkPermissions()
      if (!permissions.steps && !permissions.sleep) {
        health.clearCache()
        return show({ kind: 'disconnected', denied: health.wasAsked() })
      }
      show({ kind: 'connected', data: await health.readSnapshot(permissions), failed: false })
    } catch (error) {
      console.warn('Health Connect:', error)
      const data = health.cachedSnapshot()
      show(data ? { kind: 'connected', data, failed: true } : { kind: 'error' })
    }
  }, [])

  const connect = useCallback(async () => {
    try {
      await health.requestPermissions()
    } catch (error) {
      console.warn('Health Connect:', error)
    }
    await refresh()
  }, [refresh])

  useRefreshOnResume(refresh)

  return { state, refresh, connect }
}

/** Llama a `refresh` al montar y cada vez que se vuelve a la app (solo en el APK). */
export function useRefreshOnResume(refresh: () => Promise<unknown>) {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    void refresh()
    let gone = false
    let remove: (() => void) | undefined
    void import('@capacitor/app')
      .then(({ App }) => App.addListener('resume', () => void refresh()))
      .then((handle) => {
        if (gone) void handle.remove()
        else remove = () => void handle.remove()
      })
    return () => {
      gone = true
      remove?.()
    }
  }, [refresh])
}
