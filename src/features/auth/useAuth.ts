import { useCallback, useEffect, useState } from 'react';
import { authService } from '../../services/authService';
import { supabaseConfigurado } from '../../services/supabase';
import type { Profile } from '../../types';

export interface AuthState {
  loading: boolean;
  signedIn: boolean;
  recovery: boolean;
  profile: Profile | null;
  refresh: () => void;
  endRecovery: () => void;
}

export function useAuth(): AuthState {
  const [loading, setLoading] = useState(supabaseConfigurado);
  const [userId, setUserId] = useState<string | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!supabaseConfigurado) return;
    let vivo = true;
    authService.getSession().then((s) => {
      if (!vivo) return;
      setUserId(s?.user.id ?? null);
      if (!s) setLoading(false);
    });
    const off = authService.onChange((s, rec) => {
      setUserId(s?.user.id ?? null);
      if (rec) setRecovery(true);
      if (!s) {
        setProfile(null);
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
    authService.getProfile(userId).then((p) => {
      if (!vivo) return;
      setProfile(p);
      setLoading(false);
    });
    return () => {
      vivo = false;
    };
  }, [userId, tick]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const endRecovery = useCallback(() => setRecovery(false), []);

  return { loading, signedIn: userId !== null, recovery, profile, refresh, endRecovery };
}
