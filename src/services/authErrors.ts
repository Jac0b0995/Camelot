/** Forma mínima de un error de Supabase (Auth o PostgREST). */
export interface ErrorLike {
  message?: string;
  status?: number;
  code?: string;
  name?: string;
}

export type ContextoError = 'auth' | 'datos';

export const MSG_SIN_CONEXION = 'Sin conexión. Revisa tu internet.';
export const MSG_CONFIG = 'La app está mal configurada (clave de Supabase rechazada). Avisa al administrador.';
export const MSG_SESION = 'Tu sesión expiró. Vuelve a entrar.';

/** ¿El error es de red? (sin internet, DNS, CORS, Safari «Load failed»…). */
export function esErrorDeRed(e: ErrorLike): boolean {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (offline) return true;
  if (e.name === 'AuthRetryableFetchError') return true;
  return /failed to fetch|load failed|networkerror|network request failed|network error|fetch failed/i.test(e.message ?? '');
}

/**
 * Traduce un error de Supabase a un mensaje claro en español.
 * `auth`: login/registro/recuperación. `datos`: lecturas y operaciones con sesión abierta.
 */
export function mensajeDeError(e: ErrorLike, contexto: ContextoError = 'auth'): string {
  const msg = (e.message ?? '').toLowerCase();
  const code = (e.code ?? '').toLowerCase();
  const status = e.status ?? 0;

  if (esErrorDeRed(e)) return MSG_SIN_CONEXION;

  // Credenciales (Supabase responde 400 invalid_credentials: NO es 401).
  if (code === 'invalid_credentials' || msg.includes('invalid login')) return 'Correo o contraseña incorrectos.';
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) return 'Confirma tu correo antes de entrar.';
  if (code === 'user_already_exists' || msg.includes('already registered')) return 'Ese correo ya está registrado.';
  if (code === 'weak_password' || msg.includes('at least')) return 'La contraseña es muy corta (mínimo 6 caracteres).';
  if (code === 'same_password' || msg.includes('should be different')) return 'La nueva contraseña debe ser distinta a la anterior.';
  if (code === 'signup_disabled' || msg.includes('signups not allowed')) return 'El registro de cuentas está desactivado.';

  // Límite de peticiones.
  if (status === 429 || code.includes('rate_limit') || msg.includes('rate limit') || msg.includes('too many')) {
    return 'Demasiados intentos. Espera un momento y vuelve a intentar.';
  }

  // Clave rechazada: configuración, no credenciales del usuario.
  if (msg.includes('api key') || msg.includes('apikey') || code === 'invalid_api_key') return MSG_CONFIG;
  if (contexto === 'auth' && status === 401) return MSG_CONFIG;

  // Sesión vencida o sin permiso en operaciones con sesión.
  if (msg.includes('jwt') || status === 401) return MSG_SESION;
  if (status === 403 || code === '42501' || msg.includes('permission denied') || msg.includes('row-level security')) {
    return 'No tienes permiso para hacer esto.';
  }

  if (status >= 500) return 'El servidor no está disponible. Intenta de nuevo en un momento.';

  // Mensajes propios de la base de datos (triggers/RPC) se muestran tal cual.
  if (contexto === 'datos' && e.message) return e.message;
  return 'No se pudo completar la operación. Intenta de nuevo.';
}
