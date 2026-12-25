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
    const btn = 'min-h-11 rounded-xl px-4 text-sm font-medium'
    return (
      <div role="alert" className="mx-auto flex max-w-120 flex-col gap-4 p-4">
        <h1 className="text-2xl font-semibold">Algo ha fallado</h1>
        <p className="text-sm text-muted">La app ha encontrado un error. Tus datos siguen guardados en este dispositivo.</p>
        <pre className="overflow-x-auto rounded-xl border border-line bg-card p-3 text-xs whitespace-pre-wrap">{error.message}</pre>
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
