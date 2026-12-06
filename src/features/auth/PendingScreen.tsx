import { authService } from '../../services/authService';

interface Props {
  email: string | null;
  onRefresh: () => void;
}

export default function PendingScreen({ email, onRefresh }: Props) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-app p-4">
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-surface p-6 text-center">
        <h1 className="text-xl font-bold text-ink">Pendiente de activación</h1>
        <p className="text-sm text-ink-body">
          Tu cuenta fue creada. El administrador debe activarla para que puedas usar Camelot.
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
