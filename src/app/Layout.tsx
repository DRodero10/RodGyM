import { useEffect, useLayoutEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { todayStr } from '../lib/dates'
import { CalendarIcon, ChartIcon, HomeIcon, ListIcon } from '../ui/icons'
import { UpdateBanner } from '../ui/UpdateBanner'

const tabs = [
  { to: '/', label: 'Inicio', Icon: HomeIcon },
  { to: '/calendario', label: 'Calendario', Icon: CalendarIcon },
  { to: '/rutina', label: 'Rutina', Icon: ListIcon },
  { to: '/progreso', label: 'Progreso', Icon: ChartIcon },
] as const

export function Layout() {
  const { pathname } = useLocation()
  const page = useRef<HTMLDivElement>(null)
  // El día de hoy cuelga de Inicio; los demás días, del calendario.
  const section = pathname === `/dia/${todayStr()}` ? '/' : pathname.startsWith('/dia/') ? '/calendario' : pathname
  const active = tabs.findIndex((t) => (t.to === '/' ? section === '/' : section.startsWith(t.to)))

  // Transición al cambiar de ruta sin remontar la pantalla (evita parpadeos entre días).
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    page.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' })
  }, [pathname])

  // iOS solo aplica :active si hay un listener táctil.
  useEffect(() => {
    const noop = () => {}
    document.addEventListener('touchstart', noop, { passive: true })
    return () => document.removeEventListener('touchstart', noop)
  }, [])

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-120 flex-col">
      {/* Fondo bajo la barra de estado translúcida de iOS */}
      <div aria-hidden className="tabbar fixed inset-x-0 top-0 z-10 h-[env(safe-area-inset-top)]" />
      <main className="min-w-0 flex-1 overflow-x-clip pt-[calc(1rem+env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(6.5rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
        {/* Aviso de APK nuevo, encima de Inicio. */}
        {pathname === '/' && <UpdateBanner className="mb-4" />}
        <div ref={page} className="page">
          <Outlet />
        </div>
      </main>
      <nav
        aria-label="Secciones"
        className="tabbar fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-120 border-t border-line pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
      >
        <div className="relative flex">
          {active >= 0 && (
            <span
              aria-hidden
              className="tabbar-pill pointer-events-none absolute top-2 left-0 flex w-1/4 justify-center"
              style={{ translate: `${active * 100}% 0` }}
            >
              <span className="h-8 w-16 rounded-full bg-accent" />
            </span>
          )}
          {tabs.map((t, i) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.to === '/'}
              draggable={false}
              className={`relative flex min-h-16 flex-1 flex-col items-center gap-1 pt-2 pb-1.5 text-[11px] transition-colors ${
                i === active ? 'font-bold text-accent' : 'font-medium text-muted'
              }`}
            >
              <span className="flex h-8 items-center">
                <t.Icon className={`size-[22px] ${i === active ? 'text-accent-fg' : ''}`} />
              </span>
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
