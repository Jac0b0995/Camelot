import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profile } from '../types';

// Supabase simulado: cadena update().eq().is().select() → resultado configurable.
const { resultado, llamadas, fakeSupabase } = vi.hoisted(() => {
  const resultado: { value: { data: unknown; error: unknown } } = { value: { data: [{ id: 'x' }], error: null } };
  const llamadas = { update: [] as unknown[], eq: [] as unknown[], is: [] as unknown[] };
  const cadena = {
    eq: (...a: unknown[]) => (llamadas.eq.push(a), cadena),
    is: (...a: unknown[]) => (llamadas.is.push(a), cadena),
    select: () => Promise.resolve(resultado.value),
  };
  const fakeSupabase = {
    from: () => ({ update: (p: unknown) => (llamadas.update.push(p), cadena) }),
  };
  return { resultado, llamadas, fakeSupabase };
});

vi.mock('./supabase', () => ({ supabase: fakeSupabase }));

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
  resultado.value = { data: [{ id: 'u1' }], error: null };
  llamadas.update.length = 0;
  llamadas.eq.length = 0;
  llamadas.is.length = 0;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('validateOnline', () => {
  it('admin: guarda pase sin tocar Supabase ni device_id', async () => {
    const r = await offlineGuard.validateOnline(perfil({ role: 'admin' }), null, 0);
    expect(r).toEqual({ ok: true });
    expect(llamadas.update).toHaveLength(0);
    expect(store.has(DEVICE)).toBe(false);
    expect(leerPase().role).toBe('admin');
  });

  it('primer dispositivo: vincula con .is("device_id", null) y guarda pase', async () => {
    const r = await offlineGuard.validateOnline(perfil(), { admin_whatsapp: '+570000000001', offline_max_hours: 8 }, 0);
    expect(r).toEqual({ ok: true });
    expect(llamadas.update).toHaveLength(1);
    expect(llamadas.is[0]).toEqual(['device_id', null]);
    expect(llamadas.eq[0]).toEqual(['id', 'u1']);
    const parche = llamadas.update[0] as Record<string, string>;
    expect(Object.keys(parche).sort()).toEqual(['device_id', 'device_label']);
    expect(parche.device_id).toBe(JSON.parse(store.get(DEVICE)!));
    expect(leerPase().adminWhatsapp).toBe('+570000000001');
  });

  it('error de red/servidor al vincular → bloqueo device_mismatch y sin pase', async () => {
    resultado.value = { data: null, error: { message: 'network' } };
    const r = await offlineGuard.validateOnline(perfil(), null, 0);
    expect(r).toMatchObject({ ok: false, reason: 'device_mismatch' });
    expect(store.has(PASE)).toBe(false);
  });

  it('vinculación sin filas afectadas (otro equipo ganó) → device_mismatch', async () => {
    resultado.value = { data: [], error: null };
    const r = await offlineGuard.validateOnline(perfil(), null, 0);
    expect(r).toMatchObject({ ok: false, reason: 'device_mismatch' });
  });

  it('device_id remoto distinto al local → device_mismatch', async () => {
    store.set(DEVICE, JSON.stringify('local-1'));
    const r = await offlineGuard.validateOnline(perfil({ device_id: 'otro' }), null, 0);
    expect(r).toMatchObject({ ok: false, reason: 'device_mismatch' });
    expect(llamadas.update).toHaveLength(0);
    expect(store.has(PASE)).toBe(false);
  });

  it('device_id remoto igual al local → ok y guarda pase', async () => {
    store.set(DEVICE, JSON.stringify('local-1'));
    const r = await offlineGuard.validateOnline(perfil({ device_id: 'local-1' }), null, 0);
    expect(r).toEqual({ ok: true });
    expect(llamadas.update).toHaveLength(0);
    expect(leerPase().userId).toBe('u1');
  });

  it('sin settings usa 8 h por defecto', async () => {
    store.set(DEVICE, JSON.stringify('local-1'));
    await offlineGuard.validateOnline(perfil({ device_id: 'local-1' }), null, 0);
    expect(leerPase().expiresAt).toBe(T0 + 8 * HORA);
  });
});

describe('deviceMismatch', () => {
  it('null → false; igual → false; distinto → true', () => {
    store.set(DEVICE, JSON.stringify('local-1'));
    expect(offlineGuard.deviceMismatch(null)).toBe(false);
    expect(offlineGuard.deviceMismatch('local-1')).toBe(false);
    expect(offlineGuard.deviceMismatch('otro')).toBe(true);
  });
});

describe('validateOffline', () => {
  async function pase(p: Partial<Profile> = {}) {
    store.set(DEVICE, JSON.stringify('local-1'));
    await offlineGuard.validateOnline(perfil({ device_id: 'local-1', ...p }), null, 0);
  }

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
    await offlineGuard.validateOnline(perfil({ device_id: 'local-1' }), null, 0);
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
