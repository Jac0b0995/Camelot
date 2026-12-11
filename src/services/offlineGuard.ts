import { readDeviceEnv } from '../features/devices/deviceEnv';
import { classifyDevice, coarseLabel, decideSlotOutcome } from '../features/devices/deviceSlotPolicy';
import { deviceSlotService } from './deviceSlotService';
import { storageService } from './storageService';
import { WHATSAPP_MARCADOR } from './whatsapp';
import type { AccessStatus, AppSettings, BlockReason, GuardResult, Profile } from '../types';

const DEVICE_KEY = 'device_id';
const PASS_KEY = 'offline_pass';
const HOUR_MS = 3_600_000;
const DEFAULT_WA = WHATSAPP_MARCADOR;

interface OfflinePass {
  userId: string;
  email: string;
  role: 'user' | 'admin';
  status: AccessStatus;
  membershipExpiresAt: string | null;
  /** servidor − cliente al último sync (ms) */
  offsetMs: number;
  maxHours: number;
  expiresAt: number;
  lastSeenAt: number;
  adminWhatsapp: string;
}

export interface PassInfo {
  profile: Profile;
  offsetMs: number;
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

function bloqueo(reason: BlockReason, wa: string): GuardResult {
  return { ok: false, reason, adminWhatsapp: wa };
}

/** Única forma de escribir el pase. Nunca toca `profiles`. */
function savePass(profile: Profile, wa: string, horas: number, offsetMs: number): void {
  const now = Date.now();
  storageService.set<OfflinePass>(PASS_KEY, {
    userId: profile.id,
    email: profile.email,
    role: profile.role,
    status: profile.access_status,
    membershipExpiresAt: profile.membership_expires_at,
    offsetMs,
    maxHours: horas,
    expiresAt: now + horas * HOUR_MS,
    lastSeenAt: now,
    adminWhatsapp: wa,
  });
}

export const offlineGuard = {
  /**
   * Validación con conexión (carga completa): slot 1 PC + 1 Móvil (RPC `claim_device_slot`) y renovación del pase.
   * Se llama solo cuando la decisión de acceso es `allow`. El admin nunca se bloquea.
   * Solo un `conflict`/`limit_reached` EXPLÍCITO del servidor bloquea; cualquier fallo de la comprobación
   * (red, 401, 5xx, timeout, RPC inexistente) deja pasar y guarda el pase (INV-3, fail-open).
   * `replace`: el usuario eligió reemplazar el equipo registrado de este tipo.
   */
  async validateOnline(profile: Profile, settings: AppSettings | null, offsetMs: number, replace = false): Promise<GuardResult> {
    const wa = settings?.admin_whatsapp ?? DEFAULT_WA;
    const horas = settings?.offline_max_hours ?? 8;

    // Admin: exento de slots; el pase no tiene límite de 8 h.
    if (profile.role === 'admin') {
      savePass(profile, wa, horas, offsetMs);
      return { ok: true };
    }

    const env = readDeviceEnv();
    const res = await deviceSlotService.claimSlot({
      deviceId: getLocalDeviceId(),
      type: classifyDevice(env),
      label: coarseLabel(env),
      replace,
    });
    const veredicto = decideSlotOutcome(res, true);
    if (veredicto === 'conflict') return bloqueo('slot_conflict', wa);
    if (veredicto === 'limit') return bloqueo('slot_limit', wa);

    savePass(profile, wa, horas, offsetMs);
    return { ok: true };
  },

  /** UUID anónimo de este equipo (el mismo que identifica su slot). */
  localDeviceId(): string {
    return getLocalDeviceId();
  },

  /** Latido en línea: renueva el pase con datos frescos. Nunca escribe en `profiles`. */
  renewPass(profile: Profile, offsetMs: number): void {
    const pase = storageService.get<OfflinePass>(PASS_KEY);
    savePass(profile, pase?.adminWhatsapp ?? DEFAULT_WA, pase?.maxHours ?? 8, offsetMs);
  },

  /** Validación sin conexión: pase vigente (8 h) y reloj sin retroceso. El admin queda exento. */
  validateOffline(userId: string): GuardResult {
    const pase = storageService.get<OfflinePass>(PASS_KEY);
    const wa = pase?.adminWhatsapp ?? DEFAULT_WA;
    if (!pase || pase.userId !== userId) return bloqueo('no_pass', wa);
    if (pase.role === 'admin') return { ok: true };
    if (pase.status !== 'free' && pase.status !== 'paid') return bloqueo('no_pass', wa);
    // Pase antiguo (sin vencimiento guardado): obliga a revalidar en línea una vez.
    if (pase.status === 'paid' && pase.membershipExpiresAt === undefined) return bloqueo('no_pass', wa);
    const now = Date.now();
    if (now < pase.lastSeenAt) return bloqueo('clock_back', wa);
    if (now > pase.expiresAt) return bloqueo('offline_expired', wa);
    return { ok: true };
  },

  /** Perfil reconstruido desde el pase (rol, estado, vencimiento) para decidir sin conexión. */
  getPassInfo(userId: string): PassInfo | null {
    const pase = storageService.get<OfflinePass>(PASS_KEY);
    if (!pase || pase.userId !== userId) return null;
    return {
      profile: {
        id: pase.userId,
        email: pase.email ?? '',
        role: pase.role === 'admin' ? 'admin' : 'user',
        access_status: pase.status,
        device_id: null,
        membership_expires_at: pase.membershipExpiresAt ?? null,
      },
      offsetMs: pase.offsetMs ?? 0,
      adminWhatsapp: pase.adminWhatsapp,
    };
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
