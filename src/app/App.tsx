import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { ErrorBoundary } from './ErrorBoundary'
import { Layout } from './Layout'
import { CalendarPage } from '../features/calendar/CalendarPage'
import { DayPage } from '../features/day/DayPage'
import { HomePage } from '../features/home/HomePage'
import { PrivacyPage } from '../features/home/PrivacyPage'
import { SleepHistoryPage } from '../features/healthHistory/SleepHistoryPage'
import { StepsHistoryPage } from '../features/healthHistory/StepsHistoryPage'
import { RoutinePage } from '../features/routine/RoutinePage'
import { ProgressPage } from '../features/progress/ProgressPage'
import { todayStr } from '../lib/dates'
import { hideSplash } from '../native'

/** /hoy redirige a /dia/<fecha de hoy>. */
function TodayRedirect() {
  return <Navigate to={`/dia/${todayStr()}`} replace />
}

export function App() {
  // La app ya está montada: se quita la pantalla de carga de Android.
  useEffect(hideSplash, [])

  return (
    <HashRouter>
      <ErrorBoundary>
        <Routes>
          {/* Sin pestañas: también la abre Health Connect (PrivacyActivity). */}
          <Route path="privacidad" element={<PrivacyPage />} />
          <Route path="pasos" element={<StepsHistoryPage />} />
          <Route path="sueno" element={<SleepHistoryPage />} />
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="calendario" element={<CalendarPage />} />
            <Route path="hoy" element={<TodayRedirect />} />
            <Route path="dia/:fecha" element={<DayPage />} />
            <Route path="rutina" element={<RoutinePage />} />
            <Route path="progreso" element={<ProgressPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </HashRouter>
  )
}
