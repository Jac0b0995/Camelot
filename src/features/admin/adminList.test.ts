import { describe, expect, it } from 'vitest';
import type { Profile } from '../../types';
import { accionesDisponibles, categoria, requiereConfirmarFree, type Categoria } from './adminList';

const NOW = Date.parse('2026-12-11T12:00:00Z');
const DIA = 24 * 60 * 60 * 1000;

function perfil(over: Partial<Profile>): Profile {
  return {
    id: 'u1',
    email: 'a@b.co',
    role: 'user',
    access_status: 'free',
    device_id: null,
    device_label: null,
    membership_expires_at: null,
    last_renewed_at: null,
    ...over,
  } as Profile;
}

describe('categoria: paid vs expired', () => {
  it('paid con vencimiento futuro → paid', () => {
    const p = perfil({ access_status: 'paid', membership_expires_at: new Date(NOW + 10 * DIA).toISOString() });
    expect(categoria(p, NOW)).toBe('paid');
  });
  it('paid con vencimiento pasado → expired', () => {
    const p = perfil({ access_status: 'paid', membership_expires_at: new Date(NOW - 3 * DIA).toISOString() });
    expect(categoria(p, NOW)).toBe('expired');
  });
  it('paid sin fecha → expired', () => {
    expect(categoria(perfil({ access_status: 'paid' }), NOW)).toBe('expired');
  });
  it('admin manda sobre el estado', () => {
    expect(categoria(perfil({ role: 'admin', access_status: 'paid' }), NOW)).toBe('admin');
  });
});

describe('accionesDisponibles', () => {
  it('admin: sin acciones (solo lectura)', () => {
    expect(accionesDisponibles('admin', true)).toEqual([]);
  });
  it.each<Categoria>(['paid', 'expired', 'pending'])('%s incluye free, credit y suspend', (c) => {
    expect(accionesDisponibles(c)).toEqual(['free', 'credit', 'suspend']);
  });
  it('free no ofrece free; suspended no ofrece suspend', () => {
    expect(accionesDisponibles('free')).toEqual(['credit', 'suspend']);
    expect(accionesDisponibles('suspended')).toEqual(['free', 'credit']);
  });
  it('reset solo se añade con dispositivo', () => {
    expect(accionesDisponibles('paid', true)).toContain('reset');
    expect(accionesDisponibles('paid')).not.toContain('reset');
  });
});

describe('requiereConfirmarFree', () => {
  it.each<[Categoria, boolean]>([
    ['paid', true],
    ['expired', true],
    ['pending', false],
    ['suspended', false],
    ['free', false],
    ['admin', false],
  ])('%s → %s', (c, esperado) => {
    expect(requiereConfirmarFree(c)).toBe(esperado);
  });
});
