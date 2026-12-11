import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { offlineGuard } from './offlineGuard';
import { mensajeDeError, MSG_SIN_CONEXION } from './authErrors';
import type { AppSettings, Profile } from '../types';

export interface AuthResult {
  error: string | null;
  /** true si Supabase pide confirmar el correo antes de entrar. */
  needsConfirm?: boolean;
}

const NO_CONFIG = 'Supabase no está configurado.';

const normalizar = (email: string): string => email.trim().toLowerCase();

const MSG_ACCION_NO_DISPONIBLE = 'La acción aún no está disponible. Avisa al administrador técnico.';
const MSG_ACCION_FALLO = 'No se pudo completar la operación. Intenta de nuevo.';

/** Traduce errores de las RPC admin sin exponer detalles internos de la base de datos (INV-6). */
function mensajeAdminRpc(e: { code?: string; message?: string; status?: number }): string {
  if (e.code === 'P0002') return 'No se pudo guardar: la cuenta no existe o es la cuenta Admin.';
  if (e.code === '22023') return 'Estado no válido.';
  if (e.code === 'PGRST202' || e.status === 404) return MSG_ACCION_NO_DISPONIBLE;
  const m = mensajeDeError(e, 'datos');
  return m === e.message ? MSG_ACCION_FALLO : m;
}

/** Llama a una RPC admin auditada. Contrato fijo `{ error }`: nunca lanza. */
async function rpcAdmin(fn: string, args: Record<string, string>): Promise<{ error: string | null }> {
  if (!supabase) return { error: NO_CONFIG };
  try {
    const { error } = await supabase.rpc(fn, args);
    return { error: error ? mensajeAdminRpc(error) : null };
  } catch {
    return { error: MSG_SIN_CONEXION };
  }
}

export const authService = {
  async signUp(email: string, password: string): Promise<AuthResult> {
    if (!supabase) return { error: NO_CONFIG };
    try {
      const { data, error } = await supabase.auth.signUp({ email: normalizar(email), password });
      if (error) return { error: mensajeDeError(error) };
      return { error: null, needsConfirm: !data.session };
    } catch (e) {
      return { error: mensajeDeError(e as Error) };
    }
  },

  async signIn(email: string, password: string): Promise<AuthResult> {
    if (!supabase) return { error: NO_CONFIG };
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: normalizar(email), password });
      return { error: error ? mensajeDeError(error) : null };
    } catch (e) {
      return { error: mensajeDeError(e as Error) };
    }
  },

  async signOut(): Promise<void> {
    offlineGuard.clearPass();
    try {
      // scope local: cierra la sesión de este equipo aunque no haya red para avisar al servidor.
      await supabase?.auth.signOut({ scope: 'local' });
    } catch {
      /* sin red: la sesión local se limpia igualmente */
    }
  },

  async sendPasswordReset(email: string): Promise<AuthResult> {
    if (!supabase) return { error: NO_CONFIG };
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(normalizar(email), {
        redirectTo: window.location.origin,
      });
      return { error: error ? mensajeDeError(error) : null };
    } catch (e) {
      return { error: mensajeDeError(e as Error) };
    }
  },

  async updatePassword(password: string): Promise<AuthResult> {
    if (!supabase) return { error: NO_CONFIG };
    try {
      const { error } = await supabase.auth.updateUser({ password });
      return { error: error ? mensajeDeError(error) : null };
    } catch (e) {
      return { error: mensajeDeError(e as Error) };
    }
  },

  async getSession(): Promise<Session | null> {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session;
  },

  /**
   * `offline` = falló por red. `error` = la lectura falló por otro motivo (401/403/5xx):
   * NO significa que el perfil no exista, así que no debe tratarse como «pendiente».
   */
  async getProfile(userId: string): Promise<{ profile: Profile | null; offline: boolean; error: boolean }> {
    if (!supabase) return { profile: null, offline: false, error: false };
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id,email,role,access_status,device_id,device_label,membership_expires_at,last_renewed_at')
        .eq('id', userId)
        .maybeSingle();
      if (error) {
        const red = mensajeDeError(error, 'datos') === MSG_SIN_CONEXION;
        return { profile: null, offline: red, error: !red };
      }
      return { profile: (data as Profile | null) ?? null, offline: false, error: false };
    } catch {
      return { profile: null, offline: true, error: false };
    }
  },

  /** Lista de cuentas para el Panel Admin (RLS: solo el admin ve todas). */
  async listProfiles(): Promise<{ profiles: Profile[]; error: string | null }> {
    if (!supabase) return { profiles: [], error: NO_CONFIG };
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id,email,role,access_status,device_id,device_label,membership_expires_at,last_renewed_at');
      if (error) return { profiles: [], error: mensajeDeError(error, 'datos') };
      return { profiles: (data as Profile[] | null) ?? [], error: null };
    } catch {
      return { profiles: [], error: MSG_SIN_CONEXION };
    }
  },

  /** Admin: pasa una cuenta a Free (sin vencimiento) o a Suspendida. RPC auditada `admin_set_access` (migración 004). */
  async adminSetAccess(targetId: string, estado: 'free' | 'suspended'): Promise<{ error: string | null }> {
    return rpcAdmin('admin_set_access', { target_id: targetId, p_status: estado });
  },

  /**
   * Admin: libera los dispositivos (RPC auditada `admin_reset_devices`, migración 004): borra los slots PC/Móvil
   * y limpia el legado `profiles.device_id`/`device_label`; no toca estado, vencimiento ni acreditación.
   */
  async adminResetDevice(targetId: string): Promise<{ error: string | null }> {
    return rpcAdmin('admin_reset_devices', { target_id: targetId });
  },

  /** Admin: actualiza SOLO `admin_whatsapp` (RPC auditada `admin_set_whatsapp`; la auditoría no guarda el teléfono). */
  async adminSetWhatsapp(valor: string): Promise<{ error: string | null }> {
    return rpcAdmin('admin_set_whatsapp', { p_value: valor });
  },

  /** Admin: acredita +30 días con la RPC atómica de la migración 002 (hora del servidor). */
  async adminCredit30Days(targetId: string): Promise<{ error: string | null }> {
    if (!supabase) return { error: NO_CONFIG };
    try {
      const { error } = await supabase.rpc('admin_credit_30_days', { target_id: targetId });
      if (error) return { error: mensajeDeError(error, 'datos') };
      return { error: null };
    } catch {
      return { error: MSG_SIN_CONEXION };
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

  /** Como `getSettings`, pero distingue «fila inexistente» de «no se pudo leer». */
  async getSettingsResult(): Promise<{ settings: AppSettings | null; error: boolean }> {
    if (!supabase) return { settings: null, error: false };
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('admin_whatsapp,offline_max_hours')
        .eq('id', 1)
        .maybeSingle();
      if (error) return { settings: null, error: true };
      return { settings: (data as AppSettings | null) ?? null, error: false };
    } catch {
      return { settings: null, error: true };
    }
  },

  async getSettings(): Promise<AppSettings | null> {
    return (await authService.getSettingsResult()).settings;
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
