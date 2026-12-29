import { useCallback, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import type { History } from './history'
import * as health from './healthData'
import { useRefreshOnResume } from './useHealth'

export interface HistoryState {
  history: History
  status: 'web' | 'loading' | 'ready' | 'unavailable'
  /** Permisos de lectura; `null` mientras no se sepa. */
  permissions: health.Permissions | null
  access: health.HistoryAccess | null
  failed: boolean
}

/** Historial guardado al instante y, encima, lo que se lea de Health Connect. */
export function useHistory() {
  const [state, setState] = useState<HistoryState>(() => ({
    history: health.loadHistory(),
    status: Capacitor.isNativePlatform() ? 'loading' : 'web',
    permissions: null,
    access: null,
    failed: false,
  }))
  /** Solo pinta la lectura más reciente. */
  const run = useRef(0)

  const refresh = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) return
    const id = ++run.current
    const show = (next: Partial<HistoryState>) => id === run.current && setState((s) => ({ ...s, ...next }))
    try {
      if ((await health.isAvailable()) !== 'ok') return show({ status: 'unavailable' })
      const permissions = await health.checkPermissions()
      if (!permissions.steps && !permissions.sleep) return show({ status: 'ready', permissions, failed: false })
      const access = await health.historyAccess().catch(() => null)
      show({ permissions, access })
      show({ status: 'ready', ...(await health.readHistory(permissions)) })
    } catch (error) {
      console.warn('Health Connect:', error)
      show({ status: 'ready', failed: true })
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

  return { ...state, refresh, connect }
}
