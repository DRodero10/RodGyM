import { NavLink, Outlet, useLocation } from 'react-router'
import { todayStr } from '../lib/dates'

const tabs = [
  { to: '/', label: 'Calendario', icon: '▦', end: true },
  { to: '/hoy', label: 'Hoy', icon: '●', match: '/dia/' },
  { to: '/rutina', label: 'Rutina', icon: '☰' },
  { to: '/progreso', label: 'Progreso', icon: '↗' },
] as const

export function Layout() {
  const { pathname } = useLocation()
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-120 flex-col">
      <main className="flex-1 px-4 pt-4 pb-24">
        <Outlet />
      </main>
      <nav
        aria-label="Secciones"
        className="fixed inset-x-0 bottom-0 z-10 mx-auto flex w-full max-w-120 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        {tabs.map((t) => {
          const isToday = 'match' in t
          const forceActive = isToday && pathname.startsWith(t.match)
          return (
            <NavLink
              key={t.to}
              to={isToday ? `/dia/${todayStr()}` : t.to}
              end={'end' in t ? t.end : false}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs ${
                  (isToday ? forceActive : isActive) ? 'text-accent' : 'text-muted'
                }`
              }
            >
              <span aria-hidden className="text-lg leading-none">
                {t.icon}
              </span>
              {t.label}
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
