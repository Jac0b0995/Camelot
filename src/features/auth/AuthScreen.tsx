import { useEffect, useState, type FormEvent } from 'react';
import { MSG_CONFIG } from '../../services/authErrors';
import { authService } from '../../services/authService';
import { forzarChequeo } from '../../services/pwaService';
import { configProblema } from '../../services/supabase';

type Vista = 'login' | 'registro' | 'olvide';

const input =
  'w-full rounded-xl bg-raised px-4 py-3 text-ink placeholder:text-ink-mute focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';
const boton =
  'w-full rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';
const link = 'text-sm text-accent-text underline';

export default function AuthScreen() {
  const [vista, setVista] = useState<Vista>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Config inválida: puede ser un bundle viejo cacheado; busca versión nueva (INV-3: sin tocar sesión).
  useEffect(() => {
    if (configProblema) forzarChequeo();
  }, []);

  const cambiar = (v: Vista) => {
    setVista(v);
    setError(null);
    setInfo(null);
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (configProblema) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (vista === 'login') {
        const r = await authService.signIn(email, password);
        if (r.error) {
          setError(r.error);
          if (r.error === MSG_CONFIG) forzarChequeo();
        }
      } else if (vista === 'registro') {
        const r = await authService.signUp(email, password);
        if (r.error) setError(r.error);
        else if (r.needsConfirm) setInfo('Cuenta creada. Revisa tu correo para confirmarla y luego entra.');
      } else {
        const r = await authService.sendPasswordReset(email);
        if (r.error) setError(r.error);
        else setInfo('Si el correo existe, te enviamos un enlace para cambiar la clave.');
      }
    } catch {
      setError('No se pudo completar la operación. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const titulo = vista === 'login' ? 'Entrar' : vista === 'registro' ? 'Crear cuenta' : 'Recuperar clave';

  return (
    <main className="flex min-h-screen items-center justify-center bg-app p-4">
      <form onSubmit={enviar} className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-surface p-6">
        <h1 className="text-xl font-bold text-ink">{titulo}</h1>
        <input
          type="email"
          required
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="email"
          placeholder="Correo"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={input}
        />
        {vista !== 'olvide' && (
          <input
            type="password"
            required
            minLength={vista === 'login' ? undefined : 6}
            autoComplete={vista === 'login' ? 'current-password' : 'new-password'}
            placeholder="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={input}
          />
        )}
        {configProblema && (
          <p role="alert" className="text-sm text-red-500">
            Configuración inválida de Supabase: {configProblema} Avisa al administrador.
          </p>
        )}
        {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
        {info && <p role="status" className="text-sm text-ink-body">{info}</p>}
        <button type="submit" disabled={busy || Boolean(configProblema)} className={boton}>
          {busy ? 'Un momento…' : titulo}
        </button>
        <div className="flex flex-col items-center gap-1">
          {vista === 'login' && (
            <>
              <button type="button" className={link} onClick={() => cambiar('registro')}>
                Crear cuenta nueva
              </button>
              <button type="button" className={link} onClick={() => cambiar('olvide')}>
                Olvidé mi clave
              </button>
            </>
          )}
          {vista !== 'login' && (
            <button type="button" className={link} onClick={() => cambiar('login')}>
              Volver a entrar
            </button>
          )}
        </div>
      </form>
    </main>
  );
}
