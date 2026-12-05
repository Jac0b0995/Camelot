import { useCallback, useEffect, useState } from 'react';
import { authService } from '../../services/authService';
import { offlineGuard } from '../../services/offlineGuard';
import { supabaseConfigurado } from '../../services/supabase';
import type { GuardResult, Profile } from '../../types';

const HEARTBEAT_MS = 60_000;

/** Perfil mínimo para entrar sin conexión (el pase solo existe para free/paid). */
const PERFIL_OFFLINE: Profile = {
  id: '',
  email: '',
  role: 'user',
  access_status: 'free',
  device_id: null,
  membership_expires_at: null,
};

export interface AuthState {
  loading: boolean;
  signedIn: boolean;
  recovery: boolean;
  profile: Profile | null;
  guard: GuardResult | null;
  adminWhatsapp: string;
  refresh: () => void;
  endRecovery: () => void;
}

export function useAuth(): AuthState {
  const [loading, setLoading] = useState(supabaseConfigurado);
  const [userId, setUserId] = useState<string | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [guard, setGuard] = useState<GuardResult | null>(null);
  const [adminWhatsapp, setAdminWhatsapp] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!supabaseConfigurado) return;
    let vivo = true;
    authService
      .getSession()
      .then((s) => {
        if (!vivo) return;
        setUserId(s?.user.id ?? null);
        if (!s) setLoading(false);
      })
      .catch(() => {
        if (vivo) setLoading(false);
      });
    const off = authService.onChange((s, rec) => {
      setUserId(s?.user.id ?? null);
      if (rec) setRecovery(true);
      if (!s) {
        setProfile(null);
        setGuard(null);
        setLoading(false);
      }
    });
    return () => {
      vivo = false;
      off();
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    let vivo = true;
    (async () => {
      const { profile: p, offline } = await authService.getProfile(userId);
      if (!vivo) return;
      if (offline) {
        // Sin conexión: solo el pase local decide. El pase solo existe para cuentas free/paid.
        const g = offlineGuard.validateOffline(userId);
        setGuard(g);
        setProfile(g.ok ? { ...PERFIL_OFFLINE, id: userId } : null);
        setLoading(false);
        return;
      }
      if (p && (p.access_status === 'free' || p.access_status === 'paid')) {
        const settings = await authService.getSettings();
        const g = await offlineGuard.validateOnline(p, settings);
        if (!vivo) return;
        setAdminWhatsapp(settings?.admin_whatsapp ?? '');
        setGuard(g);
      } else {
        setGuard(null);
      }
      setProfile(p);
      setLoading(false);
    })().catch(() => {
      if (vivo) setLoading(false);
    });
    return () => {
      vivo = false;
    };
  }, [userId, tick]);

  // Latido: marca "última vez visto" y, sin conexión, revalida el pase.
  useEffect(() => {
    if (!userId || !guard?.ok) return;
    const id = window.setInterval(() => {
      if (!navigator.onLine) {
        const g = offlineGuard.validateOffline(userId);
        if (!g.ok) {
          setGuard(g);
          return;
        }
      }
      offlineGuard.touch();
    }, HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, [userId, guard]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const endRecovery = useCallback(() => setRecovery(false), []);

  return { loading, signedIn: userId !== null, recovery, profile, guard, adminWhatsapp, refresh, endRecovery };
}
