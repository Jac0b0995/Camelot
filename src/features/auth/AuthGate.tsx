import type { ReactNode } from 'react';
import RenewalBanner from '../../components/RenewalBanner';
import DeviceLimitScreen from '../devices/DeviceLimitScreen';
import { isSlotBlock } from '../devices/deviceSlotPolicy';
import { useT } from '../../i18n/langContext';
import { configProblema, supabaseConfigurado } from '../../services/supabase';
import type { GuardResult, Profile } from '../../types';
import AuthScreen from './AuthScreen';
import BlockedScreen from './BlockedScreen';
import MembershipBlockedScreen from './MembershipBlockedScreen';
import PendingScreen from './PendingScreen';
import ResetPasswordScreen from './ResetPasswordScreen';
import { resolverPantalla } from './gateDecision';
import { useAuth } from './useAuth';

/** Decide quién entra según rol, estado y vencimiento. Sin Supabase configurado, deja pasar. */
export interface GateContext {
  isAdmin: boolean;
  nowMs: number;
  /** null si Supabase no está configurado. */
  profile: Profile | null;
  adminWhatsapp: string;
  guard: GuardResult | null;
}

type Children = ReactNode | ((ctx: GateContext) => ReactNode);

export default function AuthGate({ children }: { children: Children }) {
  const { t } = useT();
  const auth = useAuth();
  const render = (isAdmin: boolean) =>
    typeof children === 'function'
      ? children({
          isAdmin,
          nowMs: auth.nowMs,
          profile: supabaseConfigurado ? auth.profile : null,
          adminWhatsapp: auth.adminWhatsapp,
          guard: auth.guard,
        })
      : children;

  const pantalla = resolverPantalla({
    configProblema: !!configProblema,
    supabaseConfigurado,
    loading: auth.loading,
    recovery: auth.recovery,
    signedIn: auth.signedIn,
    profile: auth.profile,
    guard: auth.guard,
    nowMs: auth.nowMs,
  });
  const { profile } = auth;
  const email = profile?.email || null;

  switch (pantalla) {
    // Configuración inválida (p. ej. clave secreta o con espacios): nunca abrir la app sin login.
    case 'auth':
      return <AuthScreen />;
    case 'abierta':
      return <>{render(false)}</>;
    case 'cargando':
      return <main className="flex min-h-screen items-center justify-center bg-app text-ink-mute">{t.common.loading}</main>;
    case 'reset':
      return <ResetPasswordScreen onDone={auth.endRecovery} />;
    // El Admin entra siempre: sin banner, sin pantallas de bloqueo.
    case 'app-admin':
      return <>{render(true)}</>;
    case 'pending':
      return <PendingScreen email={email} onRefresh={auth.refresh} />;
    case 'suspended':
    case 'expired':
      return (
        <MembershipBlockedScreen
          variant={pantalla}
          email={email}
          adminWhatsapp={auth.adminWhatsapp}
          onRetry={auth.refresh}
        />
      );
    case 'bloqueo-dispositivo': {
      const g = auth.guard;
      if (!g || g.ok) return null; // inalcanzable: resolverPantalla ya lo garantiza
      if (isSlotBlock(g.reason)) {
        return (
          <DeviceLimitScreen
            reason={g.reason}
            adminWhatsapp={g.adminWhatsapp}
            email={email}
            onReplace={auth.replaceDevice}
            onRetry={auth.refresh}
          />
        );
      }
      return <BlockedScreen reason={g.reason} email={email} onRetry={auth.refresh} />;
    }
    default:
      return (
        <>
          <RenewalBanner profile={profile} adminWhatsapp={auth.adminWhatsapp} nowMs={auth.nowMs} />
          {render(false)}
        </>
      );
  }
}
