import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profile } from '../types';

// Servicio de slots simulado: la RPC devuelve la respuesta configurada (null = fallo de red/401/5xx/timeout).
const { claimSlot } = vi.hoisted(() => ({ claimSlot: vi.fn() }));

vi.mock('./deviceSlotService', () => ({ deviceSlotService: { claimSlot } }));

import { offlineGuard } from './offlineGuard';

const HORA = 3_600_000;
const T0 = Date.parse('2026-12-06T12:00:00.000Z');
const PASE = 'camelot:offline_pass';
const DEVICE = 'camelot:device_id';

let store: Map<string, string>;

function perfil(over: Partial<Profile> = {}): Profile {
  return {
    id: 'u1',
    email: 'dj@invalid.test',
    role: 'user',
    access_status: 'free',
    device_id: null,
    membership_expires_at: null,
    ...over,
  };
}

const leerPase = () => JSON.parse(store.get(PASE) ?? 'null');
const ajustarPase = (cambios: Record<string, unknown>) =>
  store.set(PASE, JSON.stringify({ ...leerPase(), ...cambios }));

beforeEach(() => {
  store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  vi.stubGlobal('navigator', { userAgent: 'vitest-agent' });
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  claimSlot.mockReset();
  claimSlot.mockResolvedValue({ status: 'ok', remainingChanges: null });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('validateOnline', () => {
  it('admin: guarda pase sin consultar slots ni crear device_id', async () => {
    const r = await offlineGuard.validateOnline(perfil({ role: 'admin' }), null, 0);
    expect(r).toEqual({ ok: true });
    expect(claimSlot).not.toHaveBeenCalled();
    expect(store.has(DEVICE)).toBe(false);
    expect(leerPase().role).toBe('admin');
  });

  it('usuario: registra el slot con UUID local, tipo y etiqueta gruesa (sin User-Agent) y guarda pase', async () => {
    claimSlot.mockResolvedValue({ status: 'registered', remainingChanges: 2 });
    const r = await offlineGuard.validateOnline(perfil(), { admin_whatsapp: '+570000000001', offline_max_hours: 8 }, 0);
    expect(r).toEqual({ ok: true });
    expect(claimSlot).toHaveBeenCalledTimes(1);
    const arg = claimSlot.mock.calls[0][0];
    expect(arg).toEqual({ deviceId: JSON.parse(store.get(DEVICE)!), type: 'desktop', label: 'other', replace: false });
    expect(JSON.stringify(arg)).not.toContain('vitest-agent');
    expect(leerPase().adminWhatsapp).toBe('+570000000001');
  });

  it('un móvil se registra como mobile', async () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) Mobile/15E148' });
    await offlineGuard.validateOnline(perfil(), null, 0);
    expect(claimSlot.mock.calls[0][0]).toMatchObject({ type: 'mobile', label: 'ios' });
  });

  it('conserva el device_id local entre llamadas (no re-registra equipos existentes)', async () => {
    store.set(DEVICE, JSON.stringify('local-1'));
    await offlineGuard.validateOnline(perfil(), null, 0);
    expect(claimSlot.mock.calls[0][0].deviceId).toBe('local-1');
    expect(offlineGuard.localDeviceId()).toBe('local-1');
  });

  it('replace=true se propaga a la RPC', async () => {
    claimSlot.mockResolvedValue({ status: 'replaced', remainingChanges: 1 });
    const r = await offlineGuard.validateOnline(perfil(), null, 0, true);
    expect(r).toEqual({ ok: true });
    expect(claimSlot.mock.calls[0][0].replace).toBe(true);
  });

  it('conflict explícito del servidor → slot_conflict y NO guarda pase', async () => {
    claimSlot.mockResolvedValue({ status: 'conflict', remainingChanges: 2 });
    const r = await offlineGuard.validateOnline(perfil(), null, 0);
    expect(r).toMatchObject({ ok: false, reason: 'slot_conflict' });
    expect(store.has(PASE)).toBe(false);
  });

  it('limit_reached explícito → slot_limit', async () => {
    claimSlot.mockResolvedValue({ status: 'limit_reached', remainingChanges: 0 });
    const r = await offlineGuard.validateOnline(perfil(), null, 0, true);
    expect(r).toMatchObject({ ok: false, reason: 'slot_limit' });
  });

  it('INV-3 fail-open: fallo de la RPC (null) → ok y guarda pase', async () => {
    claimSlot.mockResolvedValue(null);
    const r = await offlineGuard.validateOnline(perfil(), null, 0);
    expect(r).toEqual({ ok: true });
    expect(leerPase().userId).toBe('u1');
  });

  it.each(['not_approved', 'invalid_device_type', 'invalid_label', 'unauthenticated'] as const)(
    'INV-3 fail-open: estado %s no bloquea',
    async (status) => {
      claimSlot.mockResolvedValue({ status, remainingChanges: null });
      expect(await offlineGuard.validateOnline(perfil(), null, 0)).toEqual({ ok: true });
    },
  );

  it('ya no usa profiles.device_id (legado): un valor remoto distinto no bloquea', async () => {
    store.set(DEVICE, JSON.stringify('local-1'));
    const r = await offlineGuard.validateOnline(perfil({ device_id: 'otro' }), null, 0);
    expect(r).toEqual({ ok: true });
  });

  it('sin settings usa 8 h por defecto', async () => {
    await offlineGuard.validateOnline(perfil(), null, 0);
    expect(leerPase().expiresAt).toBe(T0 + 8 * HORA);
  });
});

describe('validateOffline', () => {
  async function pase(p: Partial<Profile> = {}) {
    store.set(DEVICE, JSON.stringify('local-1'));
    await offlineGuard.validateOnline(perfil({ device_id: 'local-1', ...p }), null, 0);
  }

  it('INV-3: offline nunca consulta slots ni bloquea por ellos', async () => {
    await pase();
    claimSlot.mockClear();
    vi.setSystemTime(T0 + HORA);
    expect(offlineGuard.validateOffline('u1')).toEqual({ ok: true });
    expect(claimSlot).not.toHaveBeenCalled();
  });

  it('free dentro de 8 h → ok', async () => {
    await pase();
    vi.setSystemTime(T0 + 7 * HORA);
    expect(offlineGuard.validateOffline('u1')).toEqual({ ok: true });
  });

  it('exactamente 8 h → ok; pasadas 8 h → offline_expired', async () => {
    await pase();
    vi.setSystemTime(T0 + 8 * HORA);
    expect(offlineGuard.validateOffline('u1')).toEqual({ ok: true });
    vi.setSystemTime(T0 + 8 * HORA + 1);
    expect(offlineGuard.validateOffline('u1')).toMatchObject({ ok: false, reason: 'offline_expired' });
  });

  it('admin: sin límite de 8 h ni de reloj', async () => {
    await offlineGuard.validateOnline(perfil({ role: 'admin' }), null, 0);
    vi.setSystemTime(T0 + 100 * HORA);
    expect(offlineGuard.validateOffline('u1')).toEqual({ ok: true });
    vi.setSystemTime(T0 - 10 * HORA);
    expect(offlineGuard.validateOffline('u1')).toEqual({ ok: true });
  });

  it('reloj atrasado → clock_back', async () => {
    await pase();
    vi.setSystemTime(T0 - 1);
    expect(offlineGuard.validateOffline('u1')).toMatchObject({ ok: false, reason: 'clock_back' });
  });

  it('sin pase → no_pass', () => {
    expect(offlineGuard.validateOffline('u1')).toMatchObject({ ok: false, reason: 'no_pass' });
  });

  it('pase de otro usuario → no_pass', async () => {
    await pase();
    expect(offlineGuard.validateOffline('otro-usuario')).toMatchObject({ ok: false, reason: 'no_pass' });
  });

  it('pase paid antiguo sin vencimiento guardado → no_pass', async () => {
    await pase({ access_status: 'paid', membership_expires_at: '2027-01-01T00:00:00Z' });
    const p = leerPase();
    delete p.membershipExpiresAt; // pase de una versión vieja
    store.set(PASE, JSON.stringify(p));
    expect(offlineGuard.validateOffline('u1')).toMatchObject({ ok: false, reason: 'no_pass' });
  });

  it('paid con vencimiento guardado → ok', async () => {
    await pase({ access_status: 'paid', membership_expires_at: '2027-01-01T00:00:00Z' });
    expect(offlineGuard.validateOffline('u1')).toEqual({ ok: true });
  });

  it.each(['pending', 'suspended'] as const)('status %s en el pase → no_pass', async (status) => {
    await pase();
    ajustarPase({ status });
    expect(offlineGuard.validateOffline('u1')).toMatchObject({ ok: false, reason: 'no_pass' });
  });
});

describe('touch y clearPass', () => {
  it('touch avanza lastSeenAt solo hacia adelante', async () => {
    store.set(DEVICE, JSON.stringify('local-1'));
    await offlineGuard.validateOnline(perfil(), null, 0);
    vi.setSystemTime(T0 + HORA);
    offlineGuard.touch();
    expect(leerPase().lastSeenAt).toBe(T0 + HORA);
    vi.setSystemTime(T0 + 10);
    offlineGuard.touch();
    expect(leerPase().lastSeenAt).toBe(T0 + HORA);
  });

  it('touch sin pase no hace nada', () => {
    offlineGuard.touch();
    expect(store.has(PASE)).toBe(false);
  });

  it('clearPass elimina el pase', async () => {
    await offlineGuard.validateOnline(perfil({ role: 'admin' }), null, 0);
    expect(store.has(PASE)).toBe(true);
    offlineGuard.clearPass();
    expect(store.has(PASE)).toBe(false);
  });
});
