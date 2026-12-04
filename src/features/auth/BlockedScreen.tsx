import { authService } from '../../services/authService';
import type { BlockReason } from '../../types';

interface Props {
  reason: BlockReason;
  adminWhatsapp: string;
  email: string | null;
  onRetry: () => void;
}

export default function BlockedScreen({ reason, adminWhatsapp, email, onRetry }: Props) {
  const dispositivo = reason === 'device_mismatch';
  const numero = adminWhatsapp.replace(/\D/g, '');
  const texto = encodeURIComponent(
    `Hola, mi cuenta de Camelot (${email ?? ''}) está vinculada a otro dispositivo. Necesito cambiarlo.`,
  );

  const mensaje: Record<BlockReason, string> = {
    device_mismatch: 'Tu cuenta está vinculada a otro dispositivo. Contacta al administrador para cambiarlo.',
    offline_expired: 'Tu acceso sin conexión venció. Conéctate a internet para continuar.',
    clock_back: 'Detectamos un cambio de hora en tu dispositivo. Conéctate a internet para continuar.',
    no_pass: 'Necesitas conexión a internet para validar tu acceso.',
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-app p-4">
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-surface p-6 text-center">
        <h1 className="text-xl font-bold text-ink">
          {dispositivo ? 'Dispositivo no autorizado' : 'Conexión requerida'}
        </h1>
        <p className="text-sm text-ink-body">{mensaje[reason]}</p>
        {email && <p className="text-sm text-ink-mute">{email}</p>}
        {dispositivo && (
          <a
            href={`https://wa.me/${numero}?text=${texto}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink"
          >
            Escribir al administrador por WhatsApp
          </a>
        )}
        <button
          type="button"
          onClick={onRetry}
          className={
            dispositivo
              ? 'text-sm text-accent-text underline'
              : 'rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink'
          }
        >
          Reintentar
        </button>
        <button type="button" onClick={() => authService.signOut()} className="text-sm text-accent-text underline">
          Cerrar sesión
        </button>
      </div>
    </main>
  );
}
