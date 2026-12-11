import type { AccessDecision } from '../../services/accessPolicy';
import type { PassInfo } from '../../services/offlineGuard';
import type { Profile } from '../../types';

/** Perfil mínimo cuando no hay pase: sin pase válido el guard bloquea con `no_pass`. */
export function perfilVacio(id: string): Profile {
  return { id, email: '', role: 'user', access_status: 'free', device_id: null, membership_expires_at: null };
}

export type AccionLatido = 'limpiar' | 'revincular' | 'renovar' | 'nada';

/**
 * Qué hacer tras leer el perfil en el latido de 60 s. Pura.
 * F4-01 (D2): el latido NUNCA expulsa por cambio de slot; los slots solo se verifican en carga completa online.
 */
export function decidirLatido(a: {
  permitiaAntes: boolean;
  decision: AccessDecision;
  guardOk: boolean;
}): AccionLatido {
  if (a.permitiaAntes && a.decision !== 'allow') return 'limpiar';
  if (!a.permitiaAntes && a.decision === 'allow') return 'revincular';
  if (a.decision !== 'allow' || !a.guardOk) return 'nada';
  return 'renovar';
}

export interface ResolucionOffline {
  profile: Profile;
  offsetMs: number;
  adminWhatsapp: string;
}

/**
 * Carga sin conexión o con lectura de perfil fallida (401/403/5xx): solo el pase local decide.
 * Devuelve null si hay que seguir el camino online. Nunca ordena borrar el pase ni «pending» (INV-3).
 */
export function resolverCargaOffline(a: {
  offline: boolean;
  error: unknown;
  passInfo: PassInfo | null;
  userId: string;
}): ResolucionOffline | null {
  if (!a.offline && !a.error) return null;
  return {
    profile: a.passInfo?.profile ?? perfilVacio(a.userId),
    offsetMs: a.passInfo?.offsetMs ?? 0,
    adminWhatsapp: a.passInfo?.adminWhatsapp ?? '',
  };
}

/** Estado de sesión tras cerrar sesión: todo limpio. */
export function estadoTrasSignOut() {
  return {
    profile: null,
    guard: null,
    adminWhatsapp: '',
    offsetMs: 0,
    recovery: false,
    loading: false,
  } as const;
}
