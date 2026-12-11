import { useCallback, useEffect, useRef, useState } from 'react';
import { authService } from '../../services/authService';
import { evaluateAccess } from '../../services/accessPolicy';
import { offlineGuard } from '../../services/offlineGuard';
import { supabaseConfigurado } from '../../services/supabase';
import type { GuardResult, Profile } from '../../types';
import { decidirLatido, estadoTrasSignOut, resolverCargaOffline } from './authTransitions';

const HEARTBEAT_MS = 60_000;
const MAX_TIMEOUT_MS = 2 ** 31 - 1;


export interface AuthState {
  loading: boolean;
  signedIn: boolean;
  recovery: boolean;
  profile: Profile | null;
  guard: GuardResult | null;
  adminWhatsapp: string;
  /** Hora efectiva (servidor si hubo conexión). */
  nowMs: number;
  refresh: () => void;
  endRecovery: () => void;
  /** Reemplaza el equipo registrado de este tipo (PC/Móvil) por este; resuelve el guard resultante. */
  replaceDevice: () => Promise<void>;
}

export function useAuth(): AuthState {
  const [loading, setLoading] = useState(supabaseConfigurado);
  const [userId, setUserId] = useState<string | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [guard, setGuard] = useState<GuardResult | null>(null);
  const [adminWhatsapp, setAdminWhatsapp] = useState('');
  const [offsetMs, setOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tick, setTick] = useState(0);

  // Copias para que el latido lea el valor más reciente sin reiniciarse.
  const profileRef = useRef<Profile | null>(null);
  const guardRef = useRef<GuardResult | null>(null);
  const offsetRef = useRef(0);
  const nowRef = useRef(nowMs);
  const waRef = useRef('');
  const userIdRef = useRef<string | null>(null);
  useEffect(() => {
    profileRef.current = profile;
    guardRef.current = guard;
    offsetRef.current = offsetMs;
    nowRef.current = nowMs;
    waRef.current = adminWhatsapp;
  });

  useEffect(() => {
    if (!supabaseConfigurado) return;
    let vivo = true;
    authService
      .getSession()
      .then((s) => {
        if (!vivo) return;
        userIdRef.current = s?.user.id ?? null;
        setUserId(s?.user.id ?? null);
        if (!s) setLoading(false);
      })
      .catch(() => {
        if (vivo) setLoading(false);
      });
    const off = authService.onChange((s, rec) => {
      const id = s?.user.id ?? null;
      // Sesión nueva (login): vuelve a «Cargando…» hasta leer el perfil; evita el falso «pendiente».
      if (id && id !== userIdRef.current) setLoading(true);
      userIdRef.current = id;
      setUserId(id);
      if (rec) setRecovery(true);
      if (!s) {
        const limpio = estadoTrasSignOut();
        setProfile(limpio.profile);
        setGuard(limpio.guard);
        setAdminWhatsapp(limpio.adminWhatsapp);
        setOffsetMs(limpio.offsetMs);
        setRecovery(limpio.recovery);
        setLoading(limpio.loading);
      }
    });
    return () => {
      vivo = false;
      off();
    };
  }, []);

  // Carga completa: el único camino que verifica/registra el slot de este equipo.
  useEffect(() => {
    if (!userId) return;
    let vivo = true;
    (async () => {
      const { profile: p, offline, error: falloLectura } = await authService.getProfile(userId);
      if (!vivo) return;
      if (offline || falloLectura) {
        // Sin conexión (o lectura fallida 401/403/5xx, que NO prueba que el perfil no exista):
        // solo el pase local decide; no se borra el pase ni se muestra «pendiente». (rol, estado y vencimiento salen del pase).
        const g = offlineGuard.validateOffline(userId);
        const res = resolverCargaOffline({
          offline,
          error: falloLectura,
          passInfo: offlineGuard.getPassInfo(userId),
          userId,
        });
        if (!res) return;
        setGuard(g);
        setProfile(res.profile);
        setOffsetMs(res.offsetMs);
        setAdminWhatsapp(res.adminWhatsapp);
        setNowMs(Date.now() + res.offsetMs);
        setLoading(false);
        return;
      }
      const settings = await authService.getSettings();
      const medido = await authService.getServerOffsetMs();
      if (!vivo) return;
      const offset = medido ?? offsetRef.current; // si falla la RPC: último offset conocido (o 0)
      const ahora = Date.now() + offset;
      let g: GuardResult | null = null;
      if (p && evaluateAccess(p, ahora) === 'allow') {
        g = await offlineGuard.validateOnline(p, settings, offset);
        if (!vivo) return;
      } else {
        offlineGuard.clearPass();
      }
      setAdminWhatsapp(settings?.admin_whatsapp ?? '');
      setOffsetMs(offset);
      setNowMs(ahora);
      setGuard(g);
      setProfile(p);
      setLoading(false);
    })().catch(() => {
      if (!vivo) return;
      // Sin guard resuelto la puerta quedaría en «Cargando…»: ofrece reintento.
      setGuard((g) => g ?? { ok: false, reason: 'no_pass', adminWhatsapp: waRef.current });
      setLoading(false);
    });
    return () => {
      vivo = false;
    };
  }, [userId, tick]);

  const haySesion = userId !== null;
  const esAdmin = profile?.role === 'admin';
  const cargado = profile !== null;

  // Latido de 60 s (no-admin, también en pantallas de bloqueo). NUNCA escribe en `profiles`.
  useEffect(() => {
    if (!userId || !cargado || esAdmin) return;
    let vivo = true;
    const latir = async () => {
      if (!navigator.onLine) {
        const g = offlineGuard.validateOffline(userId);
        if (!g.ok) setGuard(g);
        else if (guardRef.current?.ok) offlineGuard.touch();
        setNowMs(Date.now() + offsetRef.current);
        return;
      }
      const [medido, r] = await Promise.all([authService.getServerOffsetMs(), authService.getProfile(userId)]);
      if (!vivo || r.offline || !r.profile) return;
      const offset = medido ?? offsetRef.current;
      const ahora = Date.now() + offset;
      const antes = profileRef.current;
      const permitiaAntes = antes ? evaluateAccess(antes, nowRef.current) === 'allow' : false;
      const decision = evaluateAccess(r.profile, ahora);
      setProfile(r.profile);
      setOffsetMs(offset);
      setNowMs(ahora);
      const guardOk = guardRef.current?.ok === true;
      const accion = decidirLatido({ permitiaAntes, decision, guardOk });
      if (accion === 'limpiar') {
        offlineGuard.clearPass();
        setGuard(null);
      } else if (accion === 'revincular') {
        setTick((t) => t + 1); // flujo completo: único que verifica/registra el slot del equipo
      } else if (accion === 'renovar') {
        offlineGuard.renewPass(r.profile, offset);
      }
    };
    const id = window.setInterval(() => void latir().catch(() => {}), HEARTBEAT_MS);
    return () => {
      vivo = false;
      window.clearInterval(id);
    };
  }, [userId, cargado, esAdmin]);

  // Al vencer con la sesión abierta, actualiza la hora en ese instante (sin esperar al latido).
  useEffect(() => {
    if (!profile || profile.role === 'admin' || profile.access_status !== 'paid') return;
    if (evaluateAccess(profile, nowMs) !== 'allow') return;
    const t = profile.membership_expires_at ? Date.parse(profile.membership_expires_at) : NaN;
    if (!Number.isFinite(t)) return;
    const espera = t - (Date.now() + offsetMs);
    if (espera <= 0) return;
    const id = window.setTimeout(() => {
      const ahora = Date.now() + offsetRef.current;
      if (evaluateAccess(profile, ahora) !== 'allow') offlineGuard.clearPass();
      setNowMs(ahora);
    }, Math.min(espera + 50, MAX_TIMEOUT_MS));
    return () => window.clearTimeout(id);
  }, [profile, offsetMs, nowMs]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const endRecovery = useCallback(() => setRecovery(false), []);

  // El usuario eligió reemplazar el equipo registrado de este tipo (solo con conexión; cuenta como cambio).
  const replaceDevice = useCallback(async () => {
    const p = profileRef.current;
    if (!p || !navigator.onLine) return;
    const settings = await authService.getSettings();
    const g = await offlineGuard.validateOnline(p, settings, offsetRef.current, true);
    setGuard(g);
  }, []);

  return {
    loading,
    signedIn: haySesion,
    recovery,
    profile,
    guard,
    adminWhatsapp,
    nowMs,
    refresh,
    endRecovery,
    replaceDevice,
  };
}
