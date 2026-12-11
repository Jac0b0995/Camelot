import { useSyncExternalStore } from 'react';
import { useT } from '../i18n/langContext';
import { pwaUpdate } from '../services/pwaService';

/** Aviso en flujo (no bloquea) de versión nueva; permanece hasta que el usuario actualiza. */
export default function UpdateBanner() {
  const { t } = useT();
  const needRefresh = useSyncExternalStore(pwaUpdate.subscribe, pwaUpdate.getSnapshot);
  if (!needRefresh) return null;

  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-3 bg-accent px-4 py-2 text-sm font-semibold text-accent-ink shadow-md"
    >
      <span>{t.update.available}</span>
      <button
        type="button"
        onClick={() => void pwaUpdate.apply()}
        className="min-h-11 min-w-11 rounded-xl bg-app px-4 font-semibold text-ink"
      >
        {t.update.apply}
      </button>
    </div>
  );
}
