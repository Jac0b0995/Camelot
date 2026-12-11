export type KeyId =
  | '1A' | '2A' | '3A' | '4A' | '5A' | '6A' | '7A' | '8A' | '9A' | '10A' | '11A' | '12A'
  | '1B' | '2B' | '3B' | '4B' | '5B' | '6B' | '7B' | '8B' | '9B' | '10B' | '11B' | '12B';

export type Mode = 'major' | 'minor';

export type NotationMode = 'dual' | 'camelot' | 'openkey' | 'classic';

export type PathType = 'up' | 'continue' | 'down' | 'jump';

export interface KeyPath {
  type: PathType;
  to: KeyId;
  label: string;
  effect: string;
}

export interface KeyData {
  id: KeyId; // Camelot (1A–12B)
  mode: Mode; // B = mayor, A = menor
  classicEn: string;
  classicEs: string;
  openKey: string; // 1d–12d (mayor), 1m–12m (menor)
  accidentals: string; // alteraciones de la armadura
  paths: Record<PathType, KeyPath>;
  tips: string[];
}

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface ProgressionStep {
  key: KeyId;
  energy: number; // 1–10, para la curva de energía
}

export interface Progression {
  id: string;
  name: string;
  description: string;
  mood: string;
  durationMin: number;
  difficulty: Difficulty;
  steps: ProgressionStep[];
}

export type Theme = 'dark' | 'light';

export type AccessStatus = 'pending' | 'free' | 'paid' | 'suspended';

export interface Profile {
  id: string;
  email: string;
  role: 'user' | 'admin';
  access_status: AccessStatus;
  device_id: string | null;
  device_label?: string | null;
  membership_expires_at: string | null;
  last_renewed_at?: string | null;
}

export interface AppSettings {
  admin_whatsapp: string;
  offline_max_hours: number;
}

/** `slot_conflict` / `slot_limit`: veredicto explícito del servidor sobre 1 PC + 1 Móvil (F4-01). */
export type BlockReason = 'slot_conflict' | 'slot_limit' | 'offline_expired' | 'clock_back' | 'no_pass';

export type GuardResult = { ok: true } | { ok: false; reason: BlockReason; adminWhatsapp: string };
