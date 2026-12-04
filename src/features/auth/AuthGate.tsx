import type { ReactNode } from 'react';
import RenewalBanner from '../../components/RenewalBanner';
import { supabaseConfigurado } from '../../services/supabase';
import AuthScreen from './AuthScreen';
import BlockedScreen from './BlockedScreen';
import PendingScreen from './PendingScreen';
import ResetPasswordScreen from './ResetPasswordScreen';
import { useAuth } from './useAuth';

/** Muestra la app solo si el usuario está activo (free/paid). Sin Supabase configurado, deja pasar. */
export default function AuthGate({ children }: { children: ReactNode }) {
  const auth = useAuth();

  if (!supabaseConfigurado) return <>{children}</>;
  if (auth.loading) {
    return <main className="flex min-h-screen items-center justify-center bg-app text-ink-mute">Cargando…</main>;
  }
  if (auth.recovery && auth.signedIn) return <ResetPasswordScreen onDone={auth.endRecovery} />;
  if (!auth.signedIn) return <AuthScreen />;

  const status = auth.profile?.access_status ?? null;
  if (status === 'free' || status === 'paid') {
    if (auth.guard && !auth.guard.ok) {
      return (
        <BlockedScreen
          reason={auth.guard.reason}
          adminWhatsapp={auth.guard.adminWhatsapp}
          email={auth.profile?.email || null}
          onRetry={auth.refresh}
        />
      );
    }
    return (
      <>
        <RenewalBanner profile={auth.profile} adminWhatsapp={auth.adminWhatsapp} />
        {children}
      </>
    );
  }
  return <PendingScreen email={auth.profile?.email ?? null} status={status} onRefresh={auth.refresh} />;
}
