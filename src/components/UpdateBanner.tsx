import { useSyncExternalStore } from 'react';
import { pwaUpdate } from '../services/pwaService';

/** Aviso en flujo (no bloquea) de versión nueva; permanece hasta que el usuario actualiza. */
export default function UpdateBanner() {
  const needRefresh = useSyncExternalStore(pwaUpdate.subscribe, pwaUpdate.getSnapshot);
  if (!needRefresh) return null;

  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-3 bg-accent px-4 py-2 text-sm font-semibold text-accent-ink shadow-md"
    >
      <span>Nueva versión disponible</span>
      <button
        type="button"
        onClick={() => void pwaUpdate.apply()}
        className="min-h-11 min-w-11 rounded-xl bg-app px-4 font-semibold text-ink"
      >
        Actualizar
      </button>
    </div>
  );
}
