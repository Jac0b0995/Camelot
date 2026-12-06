import { describe, expect, it } from 'vitest';
import { leerConfig } from './supabase';

const URL_OK = 'https://abc.supabase.co';
const KEY_OK = 'sb_publishable_ABCDEFGHIJKLMNOP';
const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jwt = (role: string) => `${b64({ alg: 'HS256' })}.${b64({ role })}.firma`;

describe('leerConfig', () => {
  it('config válida: devuelve url y clave sin problema', () => {
    expect(leerConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_ANON_KEY: KEY_OK })).toEqual({ url: URL_OK, key: KEY_OK, problema: null });
  });

  it('ninguna variable: modo sin nube, sin problema', () => {
    expect(leerConfig({})).toEqual({ url: '', key: '', problema: null });
  });

  it('solo una variable: problema', () => {
    expect(leerConfig({ VITE_SUPABASE_URL: URL_OK }).problema).not.toBeNull();
    expect(leerConfig({ VITE_SUPABASE_ANON_KEY: KEY_OK }).problema).not.toBeNull();
    expect(leerConfig({ VITE_SUPABASE_URL: '   ', VITE_SUPABASE_ANON_KEY: KEY_OK }).problema).not.toBeNull();
  });

  it('recorta espacios, saltos de línea finales y barra final', () => {
    const c = leerConfig({ VITE_SUPABASE_URL: ` ${URL_OK}/\n`, VITE_SUPABASE_ANON_KEY: `${KEY_OK}\r\n` });
    expect(c).toEqual({ url: URL_OK, key: KEY_OK, problema: null });
  });

  it('rechaza URL sin https o inválida', () => {
    expect(leerConfig({ VITE_SUPABASE_URL: 'http://abc.supabase.co', VITE_SUPABASE_ANON_KEY: KEY_OK }).problema).not.toBeNull();
    expect(leerConfig({ VITE_SUPABASE_URL: 'abc.supabase.co', VITE_SUPABASE_ANON_KEY: KEY_OK }).problema).not.toBeNull();
  });

  it('permite http solo en localhost', () => {
    expect(leerConfig({ VITE_SUPABASE_URL: 'http://localhost:54321', VITE_SUPABASE_ANON_KEY: KEY_OK }).problema).toBeNull();
  });

  it('rechaza clave con espacios internos', () => {
    expect(leerConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_ANON_KEY: 'sb_publishable_AB CD' }).problema).not.toBeNull();
  });

  it('rechaza sb_secret_ y JWT service_role (INV-6); acepta JWT anon', () => {
    expect(leerConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_ANON_KEY: 'sb_secret_XYZ' }).problema).not.toBeNull();
    expect(leerConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_ANON_KEY: jwt('service_role') }).problema).not.toBeNull();
    expect(leerConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_ANON_KEY: jwt('anon') }).problema).toBeNull();
  });

  it('INV-6: el problema nunca contiene la clave (ni parte de ella)', () => {
    const claves = ['sb_secret_SUPERSECRETO123', jwt('service_role'), 'sb_publishable_AB CD_SECRETO'];
    for (const k of claves) {
      const p = leerConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_ANON_KEY: k }).problema ?? '';
      expect(p).not.toContain(k);
      expect(p).not.toContain('SECRETO');
      expect(p).not.toContain('sb_secret_');
    }
  });
});
