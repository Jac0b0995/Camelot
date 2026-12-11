import { supabase } from './supabase';
import { storageService } from './storageService';

/** Límites alineados con los CHECK de la migración 004. */
export const MAX_MESSAGE = 500;
export const MAX_STACK = 1000;
export const MAX_COMPONENT = 200;
export const MAX_QUEUE = 10;
export const REPORT_TIMEOUT_MS = 8_000;
export const QUEUE_KEY = 'errq';

const UA_FAMILY_RE = /^[A-Za-z0-9 ._-]{1,40}$/;

/** Argumentos de la RPC `log_client_error`. */
export interface ErrorPayload {
  p_message: string;
  p_stack_digest: string | null;
  p_component: string | null;
  p_app_version: string | null;
  p_route: string | null;
  p_device_type: 'desktop' | 'mobile';
  p_user_agent_family: string;
}

export interface ReportEnv {
  pathname: string;
  userAgent: string;
  coarsePointer: boolean;
  appVersion: string;
}

/** Quita URLs, rutas de archivo, emails y tokens; colapsa espacios y trunca. Pura. */
export function sanitizeText(input: unknown, max: number): string {
  const s = typeof input === 'string' ? input : '';
  return s
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, '[url]')
    .replace(/(?:\/[\w.@~-]+)+\.(?:m?[jt]sx?)(?::\d+)*/gi, '[file]')
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email]')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]')
    .replace(/\bsb_[\w-]+/g, '[token]')
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, '[token]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Familia de navegador + SO (nunca el userAgent crudo). Siempre cumple ^[A-Za-z0-9 ._-]{1,40}$. */
export function uaFamily(ua: string): string {
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\/|FxiOS\//.test(ua)
        ? 'Firefox'
        : /Chrome\/|CriOS\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : '';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Android/.test(ua)
      ? 'Android'
      : /iPhone|iPad|iPod/.test(ua)
        ? 'iOS'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : '';
  const family = `${browser} ${os}`.trim();
  return UA_FAMILY_RE.test(family) ? family : 'Unknown';
}

/** Construye el payload saneado. Pura (el entorno se inyecta). */
export function buildReport(error: unknown, componentStack: string | null | undefined, env: ReportEnv): ErrorPayload {
  const err = error instanceof Error ? error : null;
  const message = sanitizeText(err ? err.message : error, MAX_MESSAGE) || 'Error desconocido';
  return {
    p_message: message,
    p_stack_digest: sanitizeText(err?.stack, MAX_STACK) || null,
    p_component: sanitizeText(componentStack, MAX_COMPONENT) || null,
    p_app_version: sanitizeText(env.appVersion, 32) || null,
    p_route: env.pathname.split(/[?#]/)[0].slice(0, 200) || null,
    p_device_type: env.coarsePointer ? 'mobile' : 'desktop',
    p_user_agent_family: uaFamily(env.userAgent),
  };
}

function readEnv(): ReportEnv {
  const g = globalThis as { location?: Location; navigator?: Navigator; matchMedia?: (q: string) => MediaQueryList };
  const coarse = (() => {
    try {
      return g.matchMedia?.('(pointer: coarse)').matches ?? false;
    } catch {
      return false;
    }
  })();
  return {
    pathname: g.location?.pathname ?? '',
    userAgent: g.navigator?.userAgent ?? '',
    coarsePointer: coarse,
    appVersion: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '',
  };
}

function isOnline(): boolean {
  const n = (globalThis as { navigator?: Navigator }).navigator;
  return n ? n.onLine !== false : true;
}

// ── Cola (localStorage con respaldo en memoria) ──────────────────────────────
let memQueue: ErrorPayload[] = [];

function readQueue(): ErrorPayload[] {
  const stored = storageService.get<ErrorPayload[]>(QUEUE_KEY);
  return Array.isArray(stored) ? stored : memQueue;
}

function writeQueue(q: ErrorPayload[]): void {
  memQueue = q;
  storageService.set(QUEUE_KEY, q);
}

function enqueue(p: ErrorPayload): void {
  const q = readQueue();
  if (q.some((x) => x.p_message === p.p_message && x.p_component === p.p_component)) return;
  writeQueue([...q, p].slice(-MAX_QUEUE));
}

/** Envía un reporte. true solo si el servidor respondió sin error. Nunca lanza. */
async function send(p: ErrorPayload): Promise<boolean> {
  if (!supabase) return false;
  let id: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<null>((resolve) => {
      id = setTimeout(() => resolve(null), REPORT_TIMEOUT_MS);
    });
    const r = await Promise.race([Promise.resolve(supabase.rpc('log_client_error', p)), timeout]);
    return r !== null && !r.error;
  } catch {
    return false;
  } finally {
    clearTimeout(id);
  }
}

let isFlushing = false;

/** Vacía la cola en orden; se detiene al primer fallo. Un solo vaciado a la vez. Nunca lanza. */
export async function flushQueue(): Promise<void> {
  if (isFlushing) return;
  isFlushing = true;
  try {
    if (!isOnline() || !supabase) return;
    for (const p of readQueue()) {
      if (!(await send(p))) break;
      writeQueue(readQueue().filter((x) => x !== p && !(x.p_message === p.p_message && x.p_component === p.p_component)));
    }
  } catch {
    /* INV-3: reportar nunca rompe la sesión */
  } finally {
    isFlushing = false;
  }
}

/** Reporta un error del cliente (sin PII). Nunca lanza ni bloquea. */
export async function reportError(error: unknown, componentStack?: string | null): Promise<void> {
  try {
    const payload = buildReport(error, componentStack, readEnv());
    if (!isOnline() || !supabase || !(await send(payload))) enqueue(payload);
  } catch {
    /* INV-3 */
  }
}

let initialized = false;

/** Registra el vaciado al recuperar conexión (una sola vez) e intenta vaciar al arrancar. */
export function initErrorReporting(): void {
  if (initialized) return;
  initialized = true;
  try {
    globalThis.addEventListener?.('online', () => void flushQueue());
    void flushQueue();
  } catch {
    /* INV-3 */
  }
}

/** Solo para tests. */
export function __resetForTests(): void {
  memQueue = [];
  isFlushing = false;
  initialized = false;
  storageService.remove(QUEUE_KEY);
}
