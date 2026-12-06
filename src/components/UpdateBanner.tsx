import { useSyncExternalStore } from 'react';
import { pwaUpdate } from '../services/pwaService';

/** Aviso en flujo (no bloquea) de versión nueva; permanece hasta que el usuario actualiza. */
export default function UpdateBanner() {
  const needRefresh = useSyncExternalStore(pwaUpdate.subscribe, pwaUpdate.getSnapshot);
  if (!needRefresh) return null;

  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-3 bg-surface px-4 py-2 text-sm text-ink">
      <span>Nueva versión disponible</span>
      <button
        type="button"
        onClick={() => void pwaUpdate.apply()}
        className="min-h-11 rounded-xl bg-accent px-4 font-semibold text-accent-ink"
      >
        Actualizar
      </button>
    </div>
  );
}
