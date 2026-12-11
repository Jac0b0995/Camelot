import { useEffect, useState } from 'react';
import { formatoFecha } from '../admin/adminList';
import { DEVICE_TYPES, type DeviceSlotRow } from '../devices/deviceSlotPolicy';
import { fmt } from '../../i18n/i18n';
import { useT } from '../../i18n/langContext';
import { authService } from '../../services/authService';
import { deviceSlotService } from '../../services/deviceSlotService';
import { offlineGuard } from '../../services/offlineGuard';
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

/** F4-01: los 2 slots (PC y Móvil) con etiqueta gruesa. Sin conexión no consulta nada y nunca bloquea (INV-3). */
function DispositivosFila({ esteEquipoValidado }: { esteEquipoValidado: boolean }) {
  const { t } = useT();
  // undefined = cargando; null = no disponible (sin red, tabla aún inexistente o error).
  const [slots, setSlots] = useState<DeviceSlotRow[] | null | undefined>(() => (navigator.onLine ? undefined : null));

  useEffect(() => {
    if (!navigator.onLine) return;
    let vivo = true;
    void deviceSlotService.listMySlots().then((r) => {
      if (vivo) setSlots(r);
    });
    return () => {
      vivo = false;
    };
  }, []);

  const local = offlineGuard.localDeviceId();
  return (
    <Fila etiqueta={t.devices.profile.title}>
      {slots === undefined ? (
        <p role="status" aria-live="polite" className="text-sm text-ink-mute">
          {t.devices.profile.loading}
        </p>
      ) : slots === null ? (
        <p role="status" aria-live="polite" className="text-sm text-ink-mute">
          {t.devices.profile.offline}
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {DEVICE_TYPES.map((tipo) => {
            const s = slots.find((x) => x.device_type === tipo);
            const tipoTxt = t.devices.type[tipo];
            return (
              <li key={tipo}>
                {s
                  ? fmt(t.devices.profile.slot, { type: tipoTxt, label: t.devices.label[s.device_label ?? 'other'] })
                  : `${tipoTxt} · ${t.devices.profile.free}`}
                {s && esteEquipoValidado && s.device_id === local ? ` (${t.devices.profile.current})` : ''}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-1 text-xs text-ink-mute">{t.devices.profile.hint}</p>
    </Fila>
  );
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
  const validado = guard?.ok === true;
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
        {!esAdmin && <DispositivosFila esteEquipoValidado={validado} />}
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
