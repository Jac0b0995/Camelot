import type { ReactNode } from 'react';
import RenewalBanner from '../../components/RenewalBanner';
import { evaluateAccess } from '../../services/accessPolicy';
import { configProblema, supabaseConfigurado } from '../../services/supabase';
import type { GuardResult, Profile } from '../../types';
import AuthScreen from './AuthScreen';
import BlockedScreen from './BlockedScreen';
import MembershipBlockedScreen from './MembershipBlockedScreen';
import PendingScreen from './PendingScreen';
import ResetPasswordScreen from './ResetPasswordScreen';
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

  // Configuración inválida (p. ej. clave secreta o con espacios): nunca abrir la app sin login.
  if (configProblema) return <AuthScreen />;
  if (!supabaseConfigurado) return <>{render(false)}</>;
  if (auth.loading) {
    return <main className="flex min-h-screen items-center justify-center bg-app text-ink-mute">Cargando…</main>;
  }
  if (auth.recovery && auth.signedIn) return <ResetPasswordScreen onDone={auth.endRecovery} />;
  if (!auth.signedIn) return <AuthScreen />;

  const { profile } = auth;
  // El Admin entra siempre: sin banner, sin pantallas de bloqueo.
  if (profile?.role === 'admin') return <>{render(true)}</>;

  const email = profile?.email || null;
  const decision = profile ? evaluateAccess(profile, auth.nowMs) : 'pending';

  if (decision === 'pending') return <PendingScreen email={email} onRefresh={auth.refresh} />;
  if (decision === 'suspended' || decision === 'expired') {
    return (
      <MembershipBlockedScreen
        variant={decision}
        email={email}
        adminWhatsapp={auth.adminWhatsapp}
        onRetry={auth.refresh}
      />
    );
  }

  // Acceso permitido pero dispositivo aún sin validar: no mostrar contenido protegido.
  if (!auth.guard) {
    return <main className="flex min-h-screen items-center justify-center bg-app text-ink-mute">Cargando…</main>;
  }
  if (!auth.guard.ok) {
    return (
      <BlockedScreen
        reason={auth.guard.reason}
        adminWhatsapp={auth.guard.adminWhatsapp}
        email={email}
        onRetry={auth.refresh}
      />
    );
  }
  return (
    <>
      <RenewalBanner profile={profile} adminWhatsapp={auth.adminWhatsapp} nowMs={auth.nowMs} />
      {render(false)}
    </>
  );
}
