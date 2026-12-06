import { describe, expect, it } from 'vitest';
import type { PassInfo } from '../../services/offlineGuard';
import type { Profile } from '../../types';
import { decidirLatido, estadoTrasSignOut, perfilVacio, resolverCargaOffline } from './authTransitions';

const pase: PassInfo = {
  profile: {
    id: 'u1',
    email: 'a@b.co',
    role: 'user',
    access_status: 'paid',
    device_id: 'd1',
    membership_expires_at: '2027-01-01T00:00:00Z',
  } as Profile,
  offsetMs: 1234,
  adminWhatsapp: '573001112233',
};

describe('decidirLatido', () => {
  it.each([
    ['allow → suspended limpia pase', { permitiaAntes: true, decision: 'suspended', guardOk: true, mismatch: false }, 'limpiar'],
    ['allow → expired limpia pase', { permitiaAntes: true, decision: 'expired', guardOk: true, mismatch: false }, 'limpiar'],
    ['pending → allow revincula', { permitiaAntes: false, decision: 'allow', guardOk: false, mismatch: false }, 'revincular'],
    ['mismatch de dispositivo', { permitiaAntes: true, decision: 'allow', guardOk: true, mismatch: true }, 'mismatch'],
    ['todo bien renueva', { permitiaAntes: true, decision: 'allow', guardOk: true, mismatch: false }, 'renovar'],
    ['allow con guard no ok: nada', { permitiaAntes: true, decision: 'allow', guardOk: false, mismatch: true }, 'nada'],
    ['sigue pending: nada', { permitiaAntes: false, decision: 'pending', guardOk: false, mismatch: false }, 'nada'],
  ] as const)('%s', (_n, entrada, esperado) => {
    expect(decidirLatido(entrada)).toBe(esperado);
  });
});

describe('resolverCargaOffline', () => {
  it('online sin error → null (sigue camino online)', () => {
    expect(resolverCargaOffline({ offline: false, error: null, passInfo: pase, userId: 'u1' })).toBeNull();
  });

  it('offline con pase usa perfil, offset y whatsapp del pase', () => {
    expect(resolverCargaOffline({ offline: true, error: null, passInfo: pase, userId: 'u1' })).toEqual({
      profile: pase.profile,
      offsetMs: 1234,
      adminWhatsapp: '573001112233',
    });
  });

  it.each([401, 403, 500, 503])('INV-3: error %i conserva el pase y no da pending', (status) => {
    const r = resolverCargaOffline({ offline: false, error: { status }, passInfo: pase, userId: 'u1' });
    expect(r?.profile).toBe(pase.profile);
    expect(r?.profile.access_status).not.toBe('pending');
  });

  it('sin pase: perfil vacío (free, el guard bloqueará con no_pass), nunca pending', () => {
    const r = resolverCargaOffline({ offline: true, error: null, passInfo: null, userId: 'u9' });
    expect(r).toEqual({ profile: perfilVacio('u9'), offsetMs: 0, adminWhatsapp: '' });
    expect(r?.profile.access_status).not.toBe('pending');
  });
});

describe('estadoTrasSignOut', () => {
  it('limpia sesión, whatsapp, offset y recovery', () => {
    expect(estadoTrasSignOut()).toEqual({
      profile: null,
      guard: null,
      adminWhatsapp: '',
      offsetMs: 0,
      recovery: false,
      loading: false,
    });
  });
});
