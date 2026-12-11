import { useT } from '../../i18n/langContext';
import { authService } from '../../services/authService';

interface Props {
  email: string | null;
  onRefresh: () => void;
}

export default function PendingScreen({ email, onRefresh }: Props) {
  const { t } = useT();
  return (
    <main className="flex min-h-screen items-center justify-center bg-app p-4">
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-surface p-6 text-center">
        <h1 className="text-xl font-bold text-ink">{t.auth.pending.title}</h1>
        <p className="text-sm text-ink-body">{t.auth.pending.body}</p>
        {email && <p className="text-sm text-ink-mute">{email}</p>}
        <button
          type="button"
          onClick={onRefresh}
          className="rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink"
        >
          {t.auth.pending.check}
        </button>
        <button type="button" onClick={() => authService.signOut()} className="text-sm text-accent-text underline">
          {t.auth.common.signOut}
        </button>
      </div>
    </main>
  );
}
