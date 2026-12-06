/** Mínimo entre chequeos de actualización (absorbe ráfagas de visibilitychange en iOS). */
export const MIN_GAP_MS = 30_000;
/** Intervalo periódico de chequeo (REQ-07). */
export const INTERVALO_MS = 60 * 60 * 1000;

/** ¿Toca comprobar? Borde delantero: primer chequeo siempre; reloj retrocedido también. */
export function puedeComprobar(ultimoMs: number | null, ahoraMs: number, minGapMs: number = MIN_GAP_MS): boolean {
  if (ultimoMs === null) return true;
  if (ahoraMs < ultimoMs) return true;
  return ahoraMs - ultimoMs >= minGapMs;
}

interface Opciones {
  now?: () => number;
  isOnline?: () => boolean;
  minGapMs?: number;
}

/** Crea `comprobar()`: throttle, vuelo único, salta sin red y falla en silencio. */
export function crearControladorUpdate(update: () => Promise<unknown>, opts: Opciones = {}): () => Promise<void> {
  const now = opts.now ?? Date.now;
  const isOnline = opts.isOnline ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const minGapMs = opts.minGapMs ?? MIN_GAP_MS;
  let ultimo: number | null = null;
  let enVuelo = false;

  return async () => {
    if (enVuelo || !isOnline()) return;
    const ahora = now();
    if (!puedeComprobar(ultimo, ahora, minGapMs)) return;
    ultimo = ahora;
    enVuelo = true;
    try {
      await update();
    } catch {
      /* sin red o fallo transitorio: se reintenta en el siguiente ciclo */
    } finally {
      enVuelo = false;
    }
  };
}

/** Programa el chequeo cada 60 min y al volver a primer plano. Devuelve la función de limpieza. */
export function programarChequeos(update: () => Promise<unknown>, opts: Opciones = {}): () => void {
  const comprobar = crearControladorUpdate(update, opts);
  const timer = setInterval(() => void comprobar(), INTERVALO_MS);
  const onVisible = () => {
    if (document.visibilityState === 'visible') void comprobar();
  };
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

/** Mínimo entre chequeos forzados (ante fallo de config/auth), también tras error. */
export const MIN_GAP_FORZADO_MS = 10_000;

interface OpcionesForzador {
  update: () => Promise<unknown>;
  /** ¿Ya hay una versión descargada esperando? (reg.waiting) */
  getWaiting: () => unknown;
  /** Avisa de inmediato que hay versión lista. */
  onWaiting: () => void;
  now?: () => number;
  minGapMs?: number;
}

/**
 * Crea `forzar()`: si ya hay un SW en espera avisa sin red; si no, pide `update()` con
 * throttle de 10 s (incluso tras error) y vuelo único. Falla en silencio; sin storage ni caches (INV-3).
 */
export function crearForzadorUpdate(opts: OpcionesForzador): () => Promise<void> {
  const now = opts.now ?? Date.now;
  const minGapMs = opts.minGapMs ?? MIN_GAP_FORZADO_MS;
  let ultimo: number | null = null;
  let enVuelo = false;

  return async () => {
    if (opts.getWaiting()) {
      opts.onWaiting();
      return;
    }
    if (enVuelo) return;
    const ahora = now();
    if (!puedeComprobar(ultimo, ahora, minGapMs)) return;
    ultimo = ahora;
    enVuelo = true;
    try {
      await opts.update();
    } catch {
      /* sin red o fallo transitorio: el throttle ya quedó registrado */
    } finally {
      enVuelo = false;
    }
  };
}
