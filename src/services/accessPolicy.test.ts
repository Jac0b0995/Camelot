import { describe, expect, it } from 'vitest';
import { evaluateAccess } from './accessPolicy';
import type { AccessStatus } from '../types';

const AHORA = Date.parse('2026-12-06T12:00:00.000Z');
const FUTURO = new Date(AHORA + 86_400_000).toISOString();
const PASADO = new Date(AHORA - 86_400_000).toISOString();

type P = Parameters<typeof evaluateAccess>[0];
const user = (access_status: AccessStatus, membership_expires_at: string | null = null): P => ({
  role: 'user',
  access_status,
  membership_expires_at,
});
const admin = (access_status: AccessStatus, membership_expires_at: string | null = null): P => ({
  role: 'admin',
  access_status,
  membership_expires_at,
});

describe('evaluateAccess', () => {
  it.each<AccessStatus>(['pending', 'free', 'paid', 'suspended'])('admin gana a todo (%s)', (estado) => {
    expect(evaluateAccess(admin(estado), AHORA)).toBe('allow');
    expect(evaluateAccess(admin(estado, PASADO), AHORA)).toBe('allow');
  });

  it('free permite sin evaluar la fecha', () => {
    expect(evaluateAccess(user('free'), AHORA)).toBe('allow');
    expect(evaluateAccess(user('free', PASADO), AHORA)).toBe('allow');
  });

  it('pending → pending', () => {
    expect(evaluateAccess(user('pending'), AHORA)).toBe('pending');
    expect(evaluateAccess(user('pending', FUTURO), AHORA)).toBe('pending');
  });

  it('suspended → suspended', () => {
    expect(evaluateAccess(user('suspended'), AHORA)).toBe('suspended');
    expect(evaluateAccess(user('suspended', FUTURO), AHORA)).toBe('suspended');
  });

  it('paid vigente → allow', () => {
    expect(evaluateAccess(user('paid', FUTURO), AHORA)).toBe('allow');
  });

  it('paid vencido → expired', () => {
    expect(evaluateAccess(user('paid', PASADO), AHORA)).toBe('expired');
  });

  it('paid sin fecha → expired', () => {
    expect(evaluateAccess(user('paid', null), AHORA)).toBe('expired');
  });

  it('paid con fecha inválida → expired', () => {
    expect(evaluateAccess(user('paid', 'basura'), AHORA)).toBe('expired');
  });

  it('borde: vencimiento == ahora → expired', () => {
    expect(evaluateAccess(user('paid', new Date(AHORA).toISOString()), AHORA)).toBe('expired');
  });

  it('borde: vencimiento 1 ms en el futuro → allow', () => {
    expect(evaluateAccess(user('paid', new Date(AHORA + 1).toISOString()), AHORA)).toBe('allow');
  });
});
