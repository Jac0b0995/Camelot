import { Component, type ErrorInfo, type ReactNode } from 'react';
import { DICTS, LANG_STORAGE_KEY, resolveLang } from '../i18n/i18n';
import { reportError } from '../services/errorReportService';
import { storageService } from '../services/storageService';

/** Textos del error: nunca lanza (si algo falla, español). El boundary vive fuera de LangProvider. */
function textos() {
  try {
    return DICTS[resolveLang(storageService.get<string>(LANG_STORAGE_KEY), navigator.language)].errorBoundary;
  } catch {
    return DICTS.es.errorBoundary;
  }
}

/** Evita la pantalla en blanco: si algo falla al renderizar, muestra un mensaje limpio y reporta sin PII. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
    try {
      void reportError(error, info.componentStack);
    } catch {
      /* INV-3: reportar nunca rompe la UI */
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    const t = textos();
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-app p-6 text-center text-ink">
        <p>{t.title}</p>
        <p className="text-sm text-ink-mute">{t.hint}</p>
        <button className="rounded bg-surface px-4 py-2" onClick={() => location.reload()}>
          {t.reload}
        </button>
      </main>
    );
  }
}
