import { formatoFecha } from '../admin/adminList';
import { authService } from '../../services/authService';
import { estadoVencimiento } from '../../services/renewal';
import { urlWhatsapp, whatsappUtilizable } from '../../services/whatsapp';
import type { GuardResult, Profile } from '../../types';

const BTN = 'flex min-h-11 w-full items-center justify-center rounded-xl px-4 font-semibold';

function Fila({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-ink-mute">{etiqueta}</dt>
      <dd className="break-words text-ink">{children}</dd>
    </div>
  );
}

function textoVencimiento(iso: string | null, nowMs: number): string {
  const e = estadoVencimiento(iso, nowMs);
  const fecha = formatoFecha(iso);
  if (!e) return fecha;
  if (e.tipo === 'vencida') return `${fecha} (vencida)`;
  if (e.tipo === 'hoy') return `${fecha} (vence hoy)`;
  return `${fecha} (${e.dias} ${e.dias === 1 ? 'día' : 'días'})`;
}

interface Props {
  profile: Profile;
  guard: GuardResult | null;
  adminWhatsapp: string;
  nowMs: number;
}

export default function ProfileView({ profile, guard, adminWhatsapp, nowMs }: Props) {
  const esAdmin = profile.role === 'admin';
  const tipo = esAdmin ? 'Administrador' : profile.access_status === 'paid' ? 'Pago' : 'Free';
  const mostrarVencimiento = !esAdmin && profile.access_status === 'paid';
  const vinculado = !esAdmin && guard?.ok === true;
  const mensaje = `Hola, soy ${profile.email} y te escribo desde Camelot.`;
  const url = whatsappUtilizable(adminWhatsapp) ? urlWhatsapp(adminWhatsapp, mensaje) : null;

  const cerrarSesion = () => {
    if (!navigator.onLine && !window.confirm('Sin conexión no podrás volver a entrar hasta tener internet. ¿Cerrar sesión?')) return;
    void authService.signOut();
  };

  return (
    <section className="flex w-full max-w-md flex-col gap-4 rounded-2xl bg-surface p-4">
      <h2 className="text-lg font-bold text-ink">Perfil DJ</h2>
      <dl className="flex flex-col gap-3">
        <Fila etiqueta="Correo">
          <span className="break-all">{profile.email || '—'}</span>
        </Fila>
        <Fila etiqueta="Tipo de cuenta">{tipo}</Fila>
        {mostrarVencimiento && <Fila etiqueta="Vencimiento">{textoVencimiento(profile.membership_expires_at, nowMs)}</Fila>}
        <Fila etiqueta="Dispositivo">
          {esAdmin
            ? 'No aplica'
            : vinculado
              ? `Este equipo está vinculado${profile.device_label ? `: ${profile.device_label}` : ''}`
              : 'Sin vincular'}
        </Fila>
      </dl>

      <div className="flex flex-col gap-2">
        {url ? (
          <a href={url} target="_blank" rel="noreferrer" className={`${BTN} bg-emerald-600 text-white`}>
            Escribir al administrador
          </a>
        ) : (
          <>
            <button type="button" disabled aria-disabled="true" className={`${BTN} bg-raised text-ink-body opacity-50`}>
              Escribir al administrador
            </button>
            <p role="status" className="text-sm text-ink-mute">
              El administrador aún no configuró su WhatsApp.{esAdmin ? ' Configúralo en la pestaña Admin.' : ''}
            </p>
          </>
        )}
        <button type="button" onClick={cerrarSesion} className={`${BTN} bg-raised text-ink-body`}>
          Cerrar sesión
        </button>
      </div>
    </section>
  );
}
