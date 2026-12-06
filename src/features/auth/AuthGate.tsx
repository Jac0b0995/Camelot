import type { ReactNode } from 'react';
import RenewalBanner from '../../components/RenewalBanner';
import { evaluateAccess } from '../../services/accessPolicy';
import { supabaseConfigurado } from '../../services/supabase';
import AuthScreen from './AuthScreen';
import BlockedScreen from './BlockedScreen';
import MembershipBlockedScreen from './MembershipBlockedScreen';
import PendingScreen from './PendingScreen';
import ResetPasswordScreen from './ResetPasswordScreen';
import { useAuth } from './useAuth';

/** Decide quién entra según rol, estado y vencimiento. Sin Supabase configurado, deja pasar. */
export default function AuthGate({ children }: { children: ReactNode }) {
  const auth = useAuth();

  if (!supabaseConfigurado) return <>{children}</>;
  if (auth.loading) {
    return <main className="flex min-h-screen items-center justify-center bg-app text-ink-mute">Cargando…</main>;
  }
  if (auth.recovery && auth.signedIn) return <ResetPasswordScreen onDone={auth.endRecovery} />;
  if (!auth.signedIn) return <AuthScreen />;

  const { profile } = auth;
  // El Admin entra siempre: sin banner, sin pantallas de bloqueo.
  if (profile?.role === 'admin') return <>{children}</>;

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

  if (auth.guard && !auth.guard.ok) {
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
      {children}
    </>
  );
}
