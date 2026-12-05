import { supabase } from './supabase';
import { storageService } from './storageService';
import type { AccessStatus, AppSettings, GuardResult, Profile } from '../types';

const DEVICE_KEY = 'device_id';
const PASS_KEY = 'offline_pass';
const HOUR_MS = 3_600_000;
const DEFAULT_WA = '+573000000000';

interface OfflinePass {
  userId: string;
  status: AccessStatus;
  expiresAt: number;
  lastSeenAt: number;
  adminWhatsapp: string;
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function getLocalDeviceId(): string {
  const existente = storageService.get<string>(DEVICE_KEY);
  if (existente) return existente;
  const id = newId();
  storageService.set(DEVICE_KEY, id);
  return id;
}

function bloqueo(reason: 'device_mismatch' | 'offline_expired' | 'clock_back' | 'no_pass', wa: string): GuardResult {
  return { ok: false, reason, adminWhatsapp: wa };
}

export const offlineGuard = {
  /** Validación con conexión: dispositivo estricto contra Supabase y renovación del pase. */
  async validateOnline(profile: Profile, settings: AppSettings | null): Promise<GuardResult> {
    const wa = settings?.admin_whatsapp ?? DEFAULT_WA;
    const horas = settings?.offline_max_hours ?? 8;
    const local = getLocalDeviceId();
    const esAdmin = profile.role === 'admin';

    // Admin: acceso desde cualquier dispositivo; no se compara ni se registra device_id.
    let remoto = profile.device_id;
    if (!esAdmin && remoto === null) {
      // Primer dispositivo: se registra (el trigger SQL lo permite solo si está aprobado).
      if (!supabase) return bloqueo('no_pass', wa);
      const { error } = await supabase
        .from('profiles')
        .update({ device_id: local, device_label: navigator.userAgent.slice(0, 120) })
        .eq('id', profile.id);
      if (error) return bloqueo('device_mismatch', wa);
      remoto = local;
    }
    if (!esAdmin && remoto !== local) return bloqueo('device_mismatch', wa);

    const now = Date.now();
    storageService.set<OfflinePass>(PASS_KEY, {
      userId: profile.id,
      status: profile.access_status,
      expiresAt: now + horas * HOUR_MS,
      lastSeenAt: now,
      adminWhatsapp: wa,
    });
    return { ok: true };
  },

  /** Validación sin conexión: pase vigente (8 h) y reloj sin retroceso. */
  validateOffline(userId: string): GuardResult {
    const pase = storageService.get<OfflinePass>(PASS_KEY);
    const wa = pase?.adminWhatsapp ?? DEFAULT_WA;
    if (!pase || pase.userId !== userId || (pase.status !== 'free' && pase.status !== 'paid')) {
      return bloqueo('no_pass', wa);
    }
    const now = Date.now();
    if (now < pase.lastSeenAt) return bloqueo('clock_back', wa);
    if (now > pase.expiresAt) return bloqueo('offline_expired', wa);
    return { ok: true };
  },

  /** Marca "última vez visto" (solo hacia adelante). */
  touch(): void {
    const pase = storageService.get<OfflinePass>(PASS_KEY);
    if (!pase) return;
    const now = Date.now();
    if (now > pase.lastSeenAt) storageService.set<OfflinePass>(PASS_KEY, { ...pase, lastSeenAt: now });
  },

  clearPass(): void {
    storageService.remove(PASS_KEY);
  },
};
