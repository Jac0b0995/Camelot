import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface ConfigSupabase {
  url: string;
  key: string;
  /** Texto para el usuario si la configuración es inválida. NUNCA incluye el valor de la clave (INV-6). */
  problema: string | null;
}

/** Rol del payload de un JWT, o null si no es un JWT legible. */
function rolDeJwt(key: string): string | null {
  const partes = key.split('.');
  if (partes.length !== 3) return null;
  try {
    const b64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='))) as { role?: unknown };
    return typeof json.role === 'string' ? json.role : null;
  } catch {
    return null;
  }
}

function parsearUrl(valor: string): URL | null {
  try {
    return new URL(valor);
  } catch {
    return null;
  }
}

/** Valida y normaliza las variables de entorno. Pura: sin red ni efectos. */
export function leerConfig(env: { VITE_SUPABASE_URL?: string; VITE_SUPABASE_ANON_KEY?: string }): ConfigSupabase {
  const url = (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const key = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const vacio = { url: '', key: '' };

  // Ninguna definida: modo sin nube (desarrollo), no es un error.
  if (!url && !key) return { ...vacio, problema: null };
  if (!url || !key) {
    return { ...vacio, problema: 'Falta una de las dos variables de Supabase (URL o clave pública).' };
  }

  const u = parsearUrl(url);
  const local = u !== null && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
  if (!u || (u.protocol !== 'https:' && !(local && u.protocol === 'http:'))) {
    return { ...vacio, problema: 'La URL de Supabase no es válida (debe empezar por https://).' };
  }

  if (/\s/.test(key)) {
    return { ...vacio, problema: 'La clave pública de Supabase contiene espacios o saltos de línea.' };
  }
  if (key.startsWith('sb_secret_') || rolDeJwt(key) === 'service_role') {
    return { ...vacio, problema: 'Se configuró una clave secreta de Supabase. Debe usarse la clave pública (publishable/anon).' };
  }

  return { url, key, problema: null };
}

const config = leerConfig(import.meta.env);

/** true si las variables de entorno de Supabase están configuradas y son válidas. */
export const supabaseConfigurado = config.problema === null && Boolean(config.url && config.key);

/** Motivo de configuración inválida (sin valores sensibles), o null. */
export const configProblema: string | null = config.problema;

/** Cliente de Supabase, o null si falta configuración (la app sigue funcionando sin nube). */
export const supabase: SupabaseClient | null = supabaseConfigurado ? createClient(config.url, config.key) : null;
