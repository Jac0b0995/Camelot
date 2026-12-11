import { fmt } from '../../i18n/i18n';
import { useT } from '../../i18n/langContext';
import { authService } from '../../services/authService';

interface Props {
  variant: 'expired' | 'suspended';
  email: string | null;
  /** Número de `app_settings.admin_whatsapp` (nunca escrito en el código). */
  adminWhatsapp: string;
  onRetry: () => void;
}

export default function MembershipBlockedScreen({ variant, email, adminWhatsapp, onRetry }: Props) {
  const { t } = useT();
  const m = t.auth.membership;
  const vencida = variant === 'expired';
  const numero = adminWhatsapp.replace(/\D/g, '');
  const texto = encodeURIComponent(fmt(vencida ? m.waExpired : m.waSuspended, { email: email ?? '' }));

  return (
    <main className="flex min-h-screen items-center justify-center bg-app p-4">
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-surface p-6 text-center">
        <h1 className="text-xl font-bold text-ink">{vencida ? m.expiredTitle : m.suspendedTitle}</h1>
        <p className="text-sm text-ink-body">{vencida ? m.expiredBody : m.suspendedBody}</p>
        {email && <p className="text-sm text-ink-mute">{email}</p>}
        {numero ? (
          <a
            href={`https://wa.me/${numero}?text=${texto}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink"
          >
            {m.whatsapp}
          </a>
        ) : (
          <p className="text-sm text-ink-mute">{m.offlineContact}</p>
        )}
        <button type="button" onClick={onRetry} className="text-sm text-accent-text underline">
          {m.renewed}
        </button>
        <button type="button" onClick={() => authService.signOut()} className="text-sm text-accent-text underline">
          {t.auth.common.signOut}
        </button>
      </div>
    </main>
  );
}
