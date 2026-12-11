import { useT } from '../../i18n/langContext';
import { authService } from '../../services/authService';
import type { BlockReason } from '../../types';

interface Props {
  /** Los motivos de slot (PC/Móvil) los atiende DeviceLimitScreen. */
  reason: Exclude<BlockReason, 'slot_conflict' | 'slot_limit'>;
  email: string | null;
  onRetry: () => void;
}

export default function BlockedScreen({ reason, email, onRetry }: Props) {
  const { t } = useT();
  const mensaje: Record<Props['reason'], string> = {
    offline_expired: t.auth.blocked.offline_expired,
    clock_back: t.auth.blocked.clock_back,
    no_pass: t.auth.blocked.no_pass,
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-app p-4">
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-surface p-6 text-center">
        <h1 className="text-xl font-bold text-ink">{t.auth.blocked.title}</h1>
        <p className="text-sm text-ink-body">{mensaje[reason]}</p>
        {email && <p className="text-sm text-ink-mute">{email}</p>}
        <button type="button" onClick={onRetry} className="rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink">
          {t.auth.common.retry}
        </button>
        <button type="button" onClick={() => authService.signOut()} className="text-sm text-accent-text underline">
          {t.auth.common.signOut}
        </button>
      </div>
    </main>
  );
}
