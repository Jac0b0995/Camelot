import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { offlineGuard } from './offlineGuard';
import type { AppSettings, Profile } from '../types';

function esErrorDeRed(msg: string): boolean {
  return !navigator.onLine || /fetch|network|failed/i.test(msg);
}

export interface AuthResult {
  error: string | null;
  /** true si Supabase pide confirmar el correo antes de entrar. */
  needsConfirm?: boolean;
}

const NO_CONFIG = 'Supabase no está configurado.';

function traducir(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('invalid login')) return 'Correo o contraseña incorrectos.';
  if (m.includes('already registered')) return 'Ese correo ya está registrado.';
  if (m.includes('email not confirmed')) return 'Confirma tu correo antes de entrar.';
  if (m.includes('at least')) return 'La contraseña es muy corta (mínimo 6 caracteres).';
  if (m.includes('rate limit')) return 'Demasiados intentos. Espera un momento.';
  if (m.includes('fetch')) return 'Sin conexión. Revisa tu internet.';
  return msg;
}

export const authService = {
  async signUp(email: string, password: string): Promise<AuthResult> {
    if (!supabase) return { error: NO_CONFIG };
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return { error: traducir(error.message) };
    return { error: null, needsConfirm: !data.session };
  },

  async signIn(email: string, password: string): Promise<AuthResult> {
    if (!supabase) return { error: NO_CONFIG };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? traducir(error.message) : null };
  },

  async signOut(): Promise<void> {
    offlineGuard.clearPass();
    await supabase?.auth.signOut();
  },

  async sendPasswordReset(email: string): Promise<AuthResult> {
    if (!supabase) return { error: NO_CONFIG };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    return { error: error ? traducir(error.message) : null };
  },

  async updatePassword(password: string): Promise<AuthResult> {
    if (!supabase) return { error: NO_CONFIG };
    const { error } = await supabase.auth.updateUser({ password });
    return { error: error ? traducir(error.message) : null };
  },

  async getSession(): Promise<Session | null> {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session;
  },

  /** `offline` = true si falló por red (no por perfil inexistente). */
  async getProfile(userId: string): Promise<{ profile: Profile | null; offline: boolean }> {
    if (!supabase) return { profile: null, offline: false };
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id,email,role,access_status,device_id,device_label,membership_expires_at,last_renewed_at')
        .eq('id', userId)
        .maybeSingle();
      if (error) return { profile: null, offline: esErrorDeRed(error.message) };
      return { profile: (data as Profile | null) ?? null, offline: false };
    } catch {
      return { profile: null, offline: true };
    }
  },

  /** Lista de cuentas para el Panel Admin (RLS: solo el admin ve todas). */
  async listProfiles(): Promise<{ profiles: Profile[]; error: string | null }> {
    if (!supabase) return { profiles: [], error: NO_CONFIG };
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id,email,role,access_status,device_id,device_label,membership_expires_at,last_renewed_at');
      if (error) return { profiles: [], error: esErrorDeRed(error.message) ? 'Sin conexión. Revisa tu internet.' : error.message };
      return { profiles: (data as Profile[] | null) ?? [], error: null };
    } catch {
      return { profiles: [], error: 'Sin conexión. Revisa tu internet.' };
    }
  },

  /** Admin: pasa una cuenta a Free (sin vencimiento) o a Suspendida. No toca dispositivo ni `last_renewed_at`. */
  async adminSetAccess(targetId: string, estado: 'free' | 'suspended'): Promise<{ error: string | null }> {
    if (!supabase) return { error: NO_CONFIG };
    try {
      const cambios = estado === 'free' ? { access_status: 'free', membership_expires_at: null } : { access_status: 'suspended' };
      const { data, error } = await supabase.from('profiles').update(cambios).eq('id', targetId).neq('role', 'admin').select('id');
      if (error) return { error: esErrorDeRed(error.message) ? 'Sin conexión. Revisa tu internet.' : error.message };
      if (!data || data.length === 0) return { error: 'No se pudo guardar: la cuenta no existe o no tienes permiso.' };
      return { error: null };
    } catch {
      return { error: 'Sin conexión. Revisa tu internet.' };
    }
  },

  /** Admin: desvincula el dispositivo. Limpia SOLO `device_id` y `device_label`; no toca estado, vencimiento ni acreditación. */
  async adminResetDevice(targetId: string): Promise<{ error: string | null }> {
    if (!supabase) return { error: NO_CONFIG };
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({ device_id: null, device_label: null })
        .eq('id', targetId)
        .neq('role', 'admin')
        .select('id');
      if (error) return { error: esErrorDeRed(error.message) ? 'Sin conexión. Revisa tu internet.' : error.message };
      if (!data || data.length === 0) return { error: 'No se pudo guardar: la cuenta no existe o no tienes permiso.' };
      return { error: null };
    } catch {
      return { error: 'Sin conexión. Revisa tu internet.' };
    }
  },

  /** Admin: actualiza SOLO `admin_whatsapp`. RLS bloquea en silencio (0 filas, sin error) si no eres admin. */
  async adminSetWhatsapp(valor: string): Promise<{ error: string | null }> {
    if (!supabase) return { error: NO_CONFIG };
    try {
      const { data, error } = await supabase.from('app_settings').update({ admin_whatsapp: valor }).eq('id', 1).select('id');
      if (error) return { error: esErrorDeRed(error.message) ? 'Sin conexión. Revisa tu internet.' : error.message };
      if (!data || data.length === 0) return { error: 'No se pudo guardar: no tienes permiso.' };
      return { error: null };
    } catch {
      return { error: 'Sin conexión. Revisa tu internet.' };
    }
  },

  /** Admin: acredita +30 días con la RPC atómica de la migración 002 (hora del servidor). */
  async adminCredit30Days(targetId: string): Promise<{ error: string | null }> {
    if (!supabase) return { error: NO_CONFIG };
    try {
      const { error } = await supabase.rpc('admin_credit_30_days', { target_id: targetId });
      if (error) return { error: esErrorDeRed(error.message) ? 'Sin conexión. Revisa tu internet.' : error.message };
      return { error: null };
    } catch {
      return { error: 'Sin conexión. Revisa tu internet.' };
    }
  },

  /**
   * Diferencia servidor − cliente en ms (RPC `server_now`, compensa la latencia).
   * Null si no hay conexión, la RPC no existe (migración 002 sin ejecutar) o falla.
   */
  async getServerOffsetMs(): Promise<number | null> {
    if (!supabase) return null;
    try {
      const t0 = Date.now();
      const { data, error } = await supabase.rpc('server_now');
      const t1 = Date.now();
      if (error || !data) return null;
      const servidor = Date.parse(String(data));
      if (Number.isNaN(servidor)) return null;
      return servidor - (t0 + t1) / 2;
    } catch {
      return null;
    }
  },

  async getSettings(): Promise<AppSettings | null> {
    if (!supabase) return null;
    try {
      const { data } = await supabase
        .from('app_settings')
        .select('admin_whatsapp,offline_max_hours')
        .eq('id', 1)
        .maybeSingle();
      return (data as AppSettings | null) ?? null;
    } catch {
      return null;
    }
  },

  /** Escucha cambios de sesión. Devuelve la función para dejar de escuchar. */
  onChange(cb: (session: Session | null, recovery: boolean) => void): () => void {
    if (!supabase) return () => {};
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      cb(session, event === 'PASSWORD_RECOVERY');
    });
    return () => data.subscription.unsubscribe();
  },
};
