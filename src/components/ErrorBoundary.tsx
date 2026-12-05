import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Evita la pantalla en blanco: si algo falla al renderizar, muestra el error. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-app p-6 text-center text-ink">
        <p>Algo salió mal al cargar Camelot.</p>
        <p className="text-sm text-ink-mute">{this.state.error.message}</p>
        <button className="rounded bg-surface px-4 py-2" onClick={() => location.reload()}>
          Recargar
        </button>
      </main>
    );
  }
}
