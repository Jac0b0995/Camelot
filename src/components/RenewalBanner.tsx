import { DIAS_AVISO, estadoVencimiento, urlRenovacion } from '../services/renewal';
import type { Profile } from '../types';

interface Props {
  profile: Profile | null;
  adminWhatsapp: string;
  /** Hora efectiva (servidor). */
  nowMs: number;
}

/** Aviso de renovación: solo cuentas Pago vigentes con DIAS_AVISO días o menos (incluye «vence hoy»). */
export default function RenewalBanner({ profile, adminWhatsapp, nowMs }: Props) {
  if (!profile || profile.role === 'admin' || profile.access_status !== 'paid' || !profile.email) return null;
  const estado = estadoVencimiento(profile.membership_expires_at, nowMs);
  if (!estado || estado.tipo === 'vencida') return null;
  if (estado.tipo === 'vigente' && estado.dias > DIAS_AVISO) return null;

  const texto =
    estado.tipo === 'hoy'
      ? 'Tu membresía vence hoy'
      : estado.dias === 1
        ? 'Tu membresía vence en 1 día'
        : `Tu membresía vence en ${estado.dias} días`;

  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-3 bg-surface px-4 py-2 text-sm text-ink">
      <span>{texto}</span>
      <a
        href={urlRenovacion(adminWhatsapp, profile.email)}
        target="_blank"
        rel="noreferrer"
        className="rounded-xl bg-accent px-3 py-1 font-semibold text-accent-ink"
      >
        Renovar por WhatsApp
      </a>
    </div>
  );
}
