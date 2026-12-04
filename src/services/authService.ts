import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Profile } from '../types';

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

  async getProfile(userId: string): Promise<Profile | null> {
    if (!supabase) return null;
    const { data } = await supabase
      .from('profiles')
      .select('id,email,role,access_status,device_id,membership_expires_at')
      .eq('id', userId)
      .maybeSingle();
    return (data as Profile | null) ?? null;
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
