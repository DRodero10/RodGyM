import { useEffect, useState } from 'react'
import { canScheduleExact, isNative } from '../../notifications'

/** La hora actual, refrescada cada 30 s y al volver a la app (cambio de día incluido). */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const update = () => setNow(new Date())
    const timer = setInterval(update, 30_000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return now
}

/** true si es la app Android y aún no puede programar avisos puntuales. */
export function useInexact(): boolean {
  const [inexact, setInexact] = useState(false)
  useEffect(() => {
    if (!isNative()) return
    const check = () => void canScheduleExact().then((ok) => setInexact(!ok))
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  return inexact
}
