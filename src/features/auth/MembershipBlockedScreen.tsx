import { authService } from '../../services/authService';

interface Props {
  variant: 'expired' | 'suspended';
  email: string | null;
  /** Número de `app_settings.admin_whatsapp` (nunca escrito en el código). */
  adminWhatsapp: string;
  onRetry: () => void;
}

export default function MembershipBlockedScreen({ variant, email, adminWhatsapp, onRetry }: Props) {
  const vencida = variant === 'expired';
  const numero = adminWhatsapp.replace(/\D/g, '');
  const texto = encodeURIComponent(
    vencida
      ? `Hola, mi suscripción de Camelot (${email ?? ''}) venció. Quiero renovarla.`
      : `Hola, mi cuenta de Camelot (${email ?? ''}) está suspendida. Necesito ayuda.`,
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-app p-4">
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-surface p-6 text-center">
        <h1 className="text-xl font-bold text-ink">{vencida ? 'Suscripción vencida' : 'Cuenta suspendida'}</h1>
        <p className="text-sm text-ink-body">
          {vencida
            ? 'Tu membresía venció. Contacta al administrador para renovarla.'
            : 'Tu acceso está suspendido. Contacta al administrador.'}
        </p>
        {email && <p className="text-sm text-ink-mute">{email}</p>}
        {numero ? (
          <a
            href={`https://wa.me/${numero}?text=${texto}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink"
          >
            Escribir al administrador por WhatsApp
          </a>
        ) : (
          <p className="text-sm text-ink-mute">Conéctate a internet para ver el contacto del administrador.</p>
        )}
        <button type="button" onClick={onRetry} className="text-sm text-accent-text underline">
          Ya me renovaron, revisar
        </button>
        <button type="button" onClick={() => authService.signOut()} className="text-sm text-accent-text underline">
          Cerrar sesión
        </button>
      </div>
    </main>
  );
}
