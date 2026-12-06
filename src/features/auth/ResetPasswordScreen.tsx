import { useState, type FormEvent } from 'react';
import { authService } from '../../services/authService';

export default function ResetPasswordScreen({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await authService.updatePassword(password);
      if (r.error) setError(r.error);
      else onDone();
    } catch {
      setError('No se pudo completar la operación. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-app p-4">
      <form onSubmit={enviar} className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-surface p-6">
        <h1 className="text-xl font-bold text-ink">Nueva contraseña</h1>
        <input
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          placeholder="Nueva contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl bg-raised px-4 py-3 text-ink placeholder:text-ink-mute focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        />
        {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink disabled:opacity-50"
        >
          {busy ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </form>
    </main>
  );
}
