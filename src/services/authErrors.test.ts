import { afterEach, describe, expect, it, vi } from 'vitest';
import { MSG_CONFIG, MSG_SESION, MSG_SIN_CONEXION, mensajeDeError } from './authErrors';

afterEach(() => vi.unstubAllGlobals());

describe('mensajeDeError', () => {
  it('401 Invalid API key en login → configuración, no credenciales', () => {
    expect(mensajeDeError({ message: 'Invalid API key', status: 401 })).toBe(MSG_CONFIG);
    expect(mensajeDeError({ message: '', status: 401 })).toBe(MSG_CONFIG);
    expect(mensajeDeError({ message: 'Forbidden use of secret API key in browser', status: 401 })).toBe(MSG_CONFIG);
  });

  it('400 invalid_credentials → credenciales', () => {
    expect(mensajeDeError({ message: 'Invalid login credentials', status: 400, code: 'invalid_credentials' })).toBe('Correo o contraseña incorrectos.');
  });

  it('correo sin confirmar', () => {
    expect(mensajeDeError({ message: 'Email not confirmed', status: 400, code: 'email_not_confirmed' })).toBe('Confirma tu correo antes de entrar.');
  });

  it('429 y rate limit → espera', () => {
    expect(mensajeDeError({ message: 'Too many requests', status: 429 })).toContain('Demasiados intentos');
    expect(mensajeDeError({ message: 'email rate limit exceeded', status: 429, code: 'over_email_send_rate_limit' })).toContain('Demasiados intentos');
  });

  it('errores de red (Chrome, Safari, offline)', () => {
    expect(mensajeDeError({ message: 'Failed to fetch' })).toBe(MSG_SIN_CONEXION);
    expect(mensajeDeError({ message: 'Load failed' })).toBe(MSG_SIN_CONEXION);
    expect(mensajeDeError({ message: 'x', name: 'AuthRetryableFetchError', status: 0 })).toBe(MSG_SIN_CONEXION);
    vi.stubGlobal('navigator', { onLine: false });
    expect(mensajeDeError({ message: 'cualquiera', status: 500 })).toBe(MSG_SIN_CONEXION);
  });

  it('5xx → servidor no disponible', () => {
    expect(mensajeDeError({ message: 'Internal', status: 502 })).toContain('servidor');
  });

  it('contexto datos: 401/JWT expirado → sesión; 403 → permiso; mensaje de BD se conserva', () => {
    expect(mensajeDeError({ message: 'JWT expired', status: 401 }, 'datos')).toBe(MSG_SESION);
    expect(mensajeDeError({ message: 'x', status: 403 }, 'datos')).toContain('permiso');
    expect(mensajeDeError({ message: 'Solo el admin puede acreditar.' }, 'datos')).toBe('Solo el admin puede acreditar.');
  });

  it('contraseña corta y misma contraseña', () => {
    expect(mensajeDeError({ message: 'Password should be at least 6 characters', code: 'weak_password' })).toContain('corta');
    expect(mensajeDeError({ message: 'New password should be different from the old password.', code: 'same_password' })).toContain('distinta');
  });

  it('desconocido en auth → mensaje genérico en español', () => {
    expect(mensajeDeError({ message: 'weird english' })).toBe('No se pudo completar la operación. Intenta de nuevo.');
  });
});
