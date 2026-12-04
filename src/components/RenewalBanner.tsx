import { DIAS_AVISO, diasRestantes, urlRenovacion } from '../services/renewal';
import type { Profile } from '../types';

interface Props {
  profile: Profile | null;
  adminWhatsapp: string;
}

/** Aviso de renovación: solo cuentas Pago con DIAS_AVISO días o menos. */
export default function RenewalBanner({ profile, adminWhatsapp }: Props) {
  if (!profile || profile.access_status !== 'paid' || !profile.email) return null;
  const dias = diasRestantes(profile.membership_expires_at);
  if (dias === null || dias > DIAS_AVISO) return null;

  const texto =
    dias <= 0 ? 'Tu membresía vence hoy' : dias === 1 ? 'Tu membresía vence en 1 día' : `Tu membresía vence en ${dias} días`;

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
