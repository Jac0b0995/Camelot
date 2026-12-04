import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** true si las variables de entorno de Supabase están configuradas. */
export const supabaseConfigurado = Boolean(url && anonKey);

/** Cliente de Supabase, o null si falta configuración (la app sigue funcionando sin nube). */
export const supabase: SupabaseClient | null = supabaseConfigurado
  ? createClient(url as string, anonKey as string)
  : null;
