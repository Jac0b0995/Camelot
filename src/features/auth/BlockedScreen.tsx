import { authService } from '../../services/authService';
import type { BlockReason } from '../../types';

interface Props {
  /** Los motivos de slot (PC/Móvil) los atiende DeviceLimitScreen. */
  reason: Exclude<BlockReason, 'slot_conflict' | 'slot_limit'>;
  email: string | null;
  onRetry: () => void;
}

export default function BlockedScreen({ reason, email, onRetry }: Props) {
  const mensaje: Record<Props['reason'], string> = {
    offline_expired: 'Tu acceso sin conexión venció. Conéctate a internet para continuar.',
    clock_back: 'Detectamos un cambio de hora en tu dispositivo. Conéctate a internet para continuar.',
    no_pass: 'Necesitas conexión a internet para validar tu acceso.',
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-app p-4">
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-surface p-6 text-center">
        <h1 className="text-xl font-bold text-ink">Conexión requerida</h1>
        <p className="text-sm text-ink-body">{mensaje[reason]}</p>
        {email && <p className="text-sm text-ink-mute">{email}</p>}
        <button type="button" onClick={onRetry} className="rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink">
          Reintentar
        </button>
        <button type="button" onClick={() => authService.signOut()} className="text-sm text-accent-text underline">
          Cerrar sesión
        </button>
      </div>
    </main>
  );
}
