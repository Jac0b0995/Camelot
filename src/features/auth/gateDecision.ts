import { evaluateAccess } from '../../services/accessPolicy';
import type { GuardResult, Profile } from '../../types';

export type Pantalla =
  | 'auth'
  | 'abierta'
  | 'cargando'
  | 'reset'
  | 'app-admin'
  | 'pending'
  | 'suspended'
  | 'expired'
  | 'bloqueo-dispositivo'
  | 'app';

export interface EstadoGate {
  configProblema: boolean;
  supabaseConfigurado: boolean;
  loading: boolean;
  recovery: boolean;
  signedIn: boolean;
  profile: Profile | null;
  guard: GuardResult | null;
  nowMs: number;
}

/** Decide qué pantalla mostrar. Pura: mismo orden de precedencia que tenía AuthGate. */
export function resolverPantalla(e: EstadoGate): Pantalla {
  if (e.configProblema) return 'auth';
  if (!e.supabaseConfigurado) return 'abierta';
  if (e.loading) return 'cargando';
  if (e.recovery && e.signedIn) return 'reset';
  if (!e.signedIn) return 'auth';
  if (e.profile?.role === 'admin') return 'app-admin';

  const decision = e.profile ? evaluateAccess(e.profile, e.nowMs) : 'pending';
  if (decision === 'pending' || decision === 'suspended' || decision === 'expired') return decision;

  if (!e.guard) return 'cargando';
  if (!e.guard.ok) return 'bloqueo-dispositivo';
  return 'app';
}
