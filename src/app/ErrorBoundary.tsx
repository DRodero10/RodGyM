import { Component, type ErrorInfo, type ReactNode } from 'react'

/** Evita la pantalla en blanco: muestra el error y cómo salir de él. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const btn = 'min-h-12 rounded-xl px-4 text-sm font-bold'
    return (
      <div role="alert" className="stagger mx-auto flex max-w-120 flex-col gap-4 px-4 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <h1 className="text-2xl">Algo ha fallado</h1>
        <p className="text-sm text-muted">La app ha encontrado un error. Tus datos siguen guardados en este dispositivo.</p>
        <pre className="overflow-x-auto rounded-2xl border border-line bg-card p-4 text-xs shadow-card whitespace-pre-wrap">{error.message}</pre>
        <button
          type="button"
          className={`${btn} bg-accent text-accent-fg`}
          onClick={() => {
            window.location.hash = '#/'
            this.setState({ error: null })
          }}
        >
          Volver al calendario
        </button>
        <button type="button" className={`${btn} border border-line`} onClick={() => window.location.reload()}>
          Recargar
        </button>
      </div>
    )
  }
}
