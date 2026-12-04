import { authService } from '../../services/authService';
import type { AccessStatus } from '../../types';

interface Props {
  email: string | null;
  status: AccessStatus | null;
  onRefresh: () => void;
}

export default function PendingScreen({ email, status, onRefresh }: Props) {
  const suspendida = status === 'suspended';
  return (
    <main className="flex min-h-screen items-center justify-center bg-app p-4">
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-surface p-6 text-center">
        <h1 className="text-xl font-bold text-ink">
          {suspendida ? 'Cuenta suspendida' : 'Pendiente de activación'}
        </h1>
        <p className="text-sm text-ink-body">
          {suspendida
            ? 'Tu acceso está suspendido. Contacta al administrador.'
            : 'Tu cuenta fue creada. El administrador debe activarla para que puedas usar Camelot.'}
        </p>
        {email && <p className="text-sm text-ink-mute">{email}</p>}
        <button
          type="button"
          onClick={onRefresh}
          className="rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink"
        >
          Ya me activaron, revisar
        </button>
        <button type="button" onClick={() => authService.signOut()} className="text-sm text-accent-text underline">
          Cerrar sesión
        </button>
      </div>
    </main>
  );
}
