import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, fromResult, fakeSupabase } = vi.hoisted(() => {
  const auth = {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn(),
  };
  const fromResult: { value: { data: unknown; error: unknown } } = { value: { data: null, error: null } };
  const cadena = { eq: () => cadena, maybeSingle: () => Promise.resolve(fromResult.value) };
  const fakeSupabase = { auth, from: () => ({ select: () => cadena }) };
  return { auth, fromResult, fakeSupabase };
});

vi.mock('./supabase', () => ({ supabase: fakeSupabase }));

import { authService } from './authService';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: vi.fn() });
});

describe('authService.signIn', () => {
  it('normaliza el correo (trim + minúsculas) antes de llamar a Supabase', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    const r = await authService.signIn('  Foo@Example.COM ', 'clave123');
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'foo@example.com', password: 'clave123' });
    expect(r.error).toBeNull();
  });

  it('401 Invalid API key → mensaje de configuración', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { message: 'Invalid API key', status: 401 } });
    expect((await authService.signIn('a@b.co', 'x')).error).toContain('mal configurada');
  });

  it('credenciales incorrectas (400) → mensaje de credenciales', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials', status: 400, code: 'invalid_credentials' } });
    expect((await authService.signIn('a@b.co', 'x')).error).toBe('Correo o contraseña incorrectos.');
  });

  it('si la llamada lanza una excepción, devuelve error sin propagar', async () => {
    auth.signInWithPassword.mockRejectedValue(new TypeError('Failed to fetch'));
    expect((await authService.signIn('a@b.co', 'x')).error).toBe('Sin conexión. Revisa tu internet.');
  });
});

describe('authService otros flujos de auth', () => {
  it('signUp y reset normalizan el correo', async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    vi.stubGlobal('window', { location: { origin: 'https://x.test' } });
    expect((await authService.signUp(' A@B.Co ', 'clave123')).needsConfirm).toBe(true);
    expect(auth.signUp).toHaveBeenCalledWith({ email: 'a@b.co', password: 'clave123' });
    await authService.sendPasswordReset(' A@B.Co ');
    expect(auth.resetPasswordForEmail.mock.calls[0][0]).toBe('a@b.co');
  });

  it('updatePassword con excepción devuelve error', async () => {
    auth.updateUser.mockRejectedValue(new Error('Load failed'));
    expect((await authService.updatePassword('nueva123')).error).toContain('Sin conexión');
  });

  it('signOut limpia el pase y cierra solo la sesión local, aunque falle', async () => {
    auth.signOut.mockRejectedValue(new Error('Failed to fetch'));
    await expect(authService.signOut()).resolves.toBeUndefined();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(localStorage.removeItem).toHaveBeenCalledWith('camelot:offline_pass');
  });
});

describe('authService.getProfile', () => {
  it('perfil inexistente: sin error ni offline', async () => {
    fromResult.value = { data: null, error: null };
    expect(await authService.getProfile('u1')).toEqual({ profile: null, offline: false, error: false });
  });

  it('401 JWT expired / 5xx: error=true (NO equivale a «sin perfil»)', async () => {
    fromResult.value = { data: null, error: { message: 'JWT expired', status: 401 } };
    expect(await authService.getProfile('u1')).toEqual({ profile: null, offline: false, error: true });
  });

  it('fallo de red: offline=true', async () => {
    fromResult.value = { data: null, error: { message: 'Failed to fetch' } };
    expect(await authService.getProfile('u1')).toEqual({ profile: null, offline: true, error: false });
  });
});

describe('authService.getSettingsResult', () => {
  it('distingue fallo de lectura de fila inexistente', async () => {
    fromResult.value = { data: null, error: { message: 'boom', status: 500 } };
    expect(await authService.getSettingsResult()).toEqual({ settings: null, error: true });
    fromResult.value = { data: null, error: null };
    expect(await authService.getSettingsResult()).toEqual({ settings: null, error: false });
  });
});
