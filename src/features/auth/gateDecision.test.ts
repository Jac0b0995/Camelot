import { describe, expect, it } from 'vitest';
import type { Profile } from '../../types';
import { resolverPantalla, type EstadoGate } from './gateDecision';

const AHORA = Date.parse('2026-06-01T00:00:00Z');
const FUTURO = '2027-01-01T00:00:00Z';
const PASADO = '2025-01-01T00:00:00Z';

const perfil = (o: Partial<Profile> = {}): Profile => ({
  id: 'u1',
  email: 'a@b.co',
  role: 'user',
  access_status: 'free',
  device_id: null,
  membership_expires_at: null,
  ...o,
});

const base: EstadoGate = {
  configProblema: false,
  supabaseConfigurado: true,
  loading: false,
  recovery: false,
  signedIn: true,
  profile: perfil(),
  guard: { ok: true },
  nowMs: AHORA,
};

const con = (o: Partial<EstadoGate>): EstadoGate => ({ ...base, ...o });

describe('resolverPantalla', () => {
  it.each([
    ['configProblema gana a todo', con({ configProblema: true, supabaseConfigurado: false, loading: true }), 'auth'],
    ['sin Supabase deja pasar', con({ supabaseConfigurado: false, signedIn: false }), 'abierta'],
    ['loading', con({ loading: true }), 'cargando'],
    ['recovery con sesión', con({ recovery: true }), 'reset'],
    ['recovery sin sesión → auth', con({ recovery: true, signedIn: false }), 'auth'],
    ['sin sesión', con({ signedIn: false }), 'auth'],
    ['admin entra aunque guard sea null', con({ profile: perfil({ role: 'admin' }), guard: null }), 'app-admin'],
    ['perfil null → pending', con({ profile: null }), 'pending'],
    ['pending', con({ profile: perfil({ access_status: 'pending' }) }), 'pending'],
    ['suspended', con({ profile: perfil({ access_status: 'suspended' }) }), 'suspended'],
    ['paid vencido', con({ profile: perfil({ access_status: 'paid', membership_expires_at: PASADO }) }), 'expired'],
    ['allow sin guard → cargando', con({ guard: null }), 'cargando'],
    [
      'guard bloqueado (sin pase / conflicto de slot / límite de cambios)',
      con({ guard: { ok: false, reason: 'no_pass', adminWhatsapp: '' } }),
      'bloqueo-dispositivo',
    ],
    ['slot_conflict → pantalla de límite de dispositivos', con({ guard: { ok: false, reason: 'slot_conflict', adminWhatsapp: '' } }), 'bloqueo-dispositivo'],
    ['slot_limit → pantalla de límite de dispositivos', con({ guard: { ok: false, reason: 'slot_limit', adminWhatsapp: '' } }), 'bloqueo-dispositivo'],
    ['admin con guard de slot bloqueado entra igual (exento)', con({ profile: perfil({ role: 'admin' }), guard: { ok: false, reason: 'slot_conflict', adminWhatsapp: '' } }), 'app-admin'],
    ['paid vigente con guard ok', con({ profile: perfil({ access_status: 'paid', membership_expires_at: FUTURO }) }), 'app'],
    ['free con guard ok', base, 'app'],
  ])('%s', (_n, estado, esperado) => {
    expect(resolverPantalla(estado)).toBe(esperado);
  });
});
