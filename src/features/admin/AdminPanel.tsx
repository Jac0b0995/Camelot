import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { authService } from '../../services/authService';
import { normalizarWhatsapp, whatsappUtilizable } from '../../services/whatsapp';
import type { Profile } from '../../types';
import { ETIQUETA, FILTROS, accionesDisponibles, categoria, filtrarYOrdenar, formatoFecha, requiereConfirmarFree, textoDias, vencimientoTrasAcreditar, type Accion, type Categoria, type Filtro } from './adminList';

const COLOR: Record<Categoria, string> = {
  admin: 'bg-accent text-accent-ink',
  free: 'bg-raised text-ink-body',
  paid: 'bg-emerald-600 text-white',
  expired: 'bg-red-600 text-white',
  pending: 'bg-amber-600 text-white',
  suspended: 'bg-slate-600 text-white',
};

const BTN = 'rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50';

function Fila({ p, nowMs, ocupado, onAccion, horaActual }: { p: Profile; nowMs: number; ocupado: boolean; onAccion: (a: Accion) => void; horaActual: () => number }) {
  const [confirmando, setConfirmando] = useState<'credit' | 'reset' | 'free' | null>(null);
  // Hora del servidor (estimada) fijada al abrir la confirmación de acreditar.
  const [baseCredito, setBaseCredito] = useState(nowMs);
  const cat = categoria(p, nowMs);
  // F4-01: los slots viven en `device_slots` (no visibles en la lista); «Liberar» se ofrece siempre a cuentas no-Admin.
  const acciones = accionesDisponibles(cat, true);
  const dias = textoDias(p, nowMs);
  const conFecha = cat === 'paid' || cat === 'expired';
  return (
    <li className="flex flex-col gap-2 rounded-xl bg-surface p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="truncate font-semibold text-ink">{p.email}</p>
        <p className="text-xs text-ink-mute">
          Dispositivos: 1 PC + 1 móvil
        </p>
      </div>
      <div className="flex flex-col gap-1 sm:items-end sm:text-right">
        <span className={`w-fit rounded-full px-2 py-0.5 text-xs font-semibold ${COLOR[cat]}`}>
          {ETIQUETA[cat]}
          {cat === 'admin' ? ' · solo lectura' : ''}
        </span>
        {dias && <span className="text-sm text-ink-body">{dias}</span>}
        {conFecha && <span className="text-xs text-ink-mute">Última acreditación: {formatoFecha(p.last_renewed_at)}</span>}
      </div>
      {acciones.length > 0 && (
        <div className="flex w-full flex-col gap-2 sm:basis-full">
          {confirmando ? (
            <div className="flex flex-col gap-2 rounded-lg bg-raised p-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-ink">
                {confirmando === 'credit' ? (
                  <>
                    Nuevo vencimiento: <strong>{formatoFecha(new Date(vencimientoTrasAcreditar(p, baseCredito)).toISOString())}</strong>
                  </>
                ) : confirmando === 'free' ? (
                  <>La cuenta pasará a Free y se borrará su vencimiento (no se puede recuperar). Dispositivos y acreditación histórica no cambian.</>
                ) : (
                  <>Se liberarán los slots de PC y móvil de esta cuenta. Días, estado y acreditación no cambian.</>
                )}
              </p>
              <div className="flex gap-2">
                <button
                  disabled={ocupado}
                  onClick={() => {
                    const a = confirmando;
                    setConfirmando(null);
                    onAccion(a);
                  }}
                  className={`${BTN} flex-1 ${confirmando === 'reset' || confirmando === 'free' ? 'bg-red-600' : 'bg-emerald-600'} text-white`}
                >
                  Confirmar
                </button>
                <button disabled={ocupado} onClick={() => setConfirmando(null)} className={`${BTN} flex-1 bg-surface text-ink-body`}>
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {acciones.includes('free') && (
                <button
                  disabled={ocupado}
                  onClick={() => (requiereConfirmarFree(cat) ? setConfirmando('free') : onAccion('free'))}
                  className={`${BTN} bg-raised text-ink-body`}
                >
                  {requiereConfirmarFree(cat) ? 'Bajar a Free' : 'Asignar Free'}
                </button>
              )}
              {acciones.includes('credit') && (
                <button disabled={ocupado} onClick={() => {
                    setBaseCredito(horaActual());
                    setConfirmando('credit');
                  }} className={`${BTN} bg-emerald-600 text-white`}>
                  Acreditar +30 días
                </button>
              )}
              {acciones.includes('suspend') && (
                <button disabled={ocupado} onClick={() => onAccion('suspend')} className={`${BTN} bg-slate-600 text-white`}>
                  Suspender
                </button>
              )}
              {acciones.includes('reset') && (
                <button disabled={ocupado} onClick={() => setConfirmando('reset')} className={`${BTN} bg-raised text-ink-body`}>
                  Liberar dispositivos
                </button>
              )}
              {ocupado && <span className="self-center text-xs text-ink-mute">Guardando…</span>}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function WhatsappEditor({ onUpdated }: { onUpdated?: (nuevo: string) => void }) {
  const [valor, setValor] = useState('');
  const [cargado, setCargado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    let vivo = true;
    void authService.getSettingsResult().then((r) => {
      if (!vivo) return;
      if (r.error) {
        // No se pudo leer: no habilitar el guardado a ciegas (sobrescribiría el número real).
        setAviso({ ok: false, texto: 'No se pudo cargar el número actual. Recarga e intenta de nuevo.' });
        return;
      }
      setValor(r.settings?.admin_whatsapp ?? '');
      setCargado(true);
    });
    return () => {
      vivo = false;
    };
  }, []);

  const guardar = async () => {
    setAviso(null);
    const n = normalizarWhatsapp(valor);
    if (!n.ok) {
      setAviso({ ok: false, texto: n.error });
      return;
    }
    setGuardando(true);
    const r = await authService.adminSetWhatsapp(n.valor);
    setGuardando(false);
    if (r.error) {
      setAviso({ ok: false, texto: r.error });
      return;
    }
    setValor(n.valor);
    onUpdated?.(n.valor);
    setAviso({
      ok: true,
      texto: whatsappUtilizable(n.valor) ? 'Guardado. Los DJ usarán este número.' : 'Guardado, pero es el número de ejemplo: los DJ no verán el botón de contacto.',
    });
  };

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-surface p-3">
      <label htmlFor="admin-wa" className="font-semibold text-ink">
        WhatsApp de contacto
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="admin-wa"
          type="tel"
          inputMode="tel"
          value={valor}
          disabled={!cargado || guardando}
          onChange={(e) => setValor(e.target.value)}
          placeholder="+57 300 111 2233"
          className="min-h-11 min-w-0 flex-1 rounded-xl bg-raised px-3 text-ink placeholder:text-ink-mute"
        />
        <button onClick={() => void guardar()} disabled={!cargado || guardando} className="min-h-11 rounded-xl bg-accent px-4 font-semibold text-accent-ink disabled:opacity-50">
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
      {aviso && (
        <p role="status" className={aviso.ok ? 'text-sm text-emerald-500' : 'text-sm text-red-500'}>
          {aviso.texto}
        </p>
      )}
    </div>
  );
}

export default function AdminPanel({ nowMs, onWhatsappUpdated }: { nowMs: number; onWhatsappUpdated?: (nuevo: string) => void }) {
  const [lista, setLista] = useState<Profile[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [busqueda, setBusqueda] = useState('');
  // Hora del servidor, renovada en cada carga (el Admin no tiene latido propio).
  const [ahora, setAhora] = useState(nowMs);
  const offsetRef = useRef(0);
  const [ocupadoId, setOcupadoId] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  /** Trae cuentas y hora del servidor. Devuelve true si la lista se actualizó. */
  const cargar = useCallback(async (): Promise<boolean> => {
    const [r, offset] = await Promise.all([authService.listProfiles(), authService.getServerOffsetMs()]);
    if (offset !== null) offsetRef.current = offset;
    setAhora(Date.now() + offsetRef.current);
    setError(r.error);
    if (!r.error) setLista(r.profiles);
    setCargando(false);
    return !r.error;
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const actualizar = async () => {
    setCargando(true);
    setAviso(null);
    const ok = await cargar();
    if (ok) setAviso({ ok: true, texto: 'Lista actualizada.' });
  };

  const ejecutar = async (p: Profile, accion: Accion) => {
    setOcupadoId(p.id);
    setAviso(null);
    const r =
      accion === 'credit'
        ? await authService.adminCredit30Days(p.id)
        : accion === 'reset'
          ? await authService.adminResetDevice(p.id)
          : await authService.adminSetAccess(p.id, accion === 'free' ? 'free' : 'suspended');
    if (r.error) {
      setAviso({ ok: false, texto: `No se pudo guardar (${p.email}): ${r.error} La fila quedó sin cambios.` });
      setOcupadoId(null);
      return;
    }
    const hecho = accion === 'reset' ? 'dispositivos liberados; la cuenta ya puede registrar un PC y un móvil nuevos' : accion === 'credit' ? 'acreditados +30 días' : accion === 'free' ? 'cuenta asignada a Free' : 'cuenta suspendida';
    const ok = await cargar();
    setAviso({ ok: true, texto: `Listo (${p.email}): ${hecho}.${ok ? '' : ' No se pudo refrescar la lista; pulsa «Actualizar lista».'}` });
    setOcupadoId(null);
  };

  const visibles = useMemo(() => filtrarYOrdenar(lista, filtro, busqueda, ahora), [lista, filtro, busqueda, ahora]);

  return (
    <section className="flex w-full max-w-3xl flex-col gap-3">
      <WhatsappEditor onUpdated={onWhatsappUpdated} />
      <div className="flex gap-2">
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por correo…"
          className="min-w-0 flex-1 rounded-xl bg-surface px-3 py-2 text-ink placeholder:text-ink-mute"
        />
        <button onClick={() => void actualizar()} disabled={cargando || ocupadoId !== null} className="rounded-xl bg-raised px-3 py-2 text-sm font-semibold text-ink-body disabled:opacity-50">
          {cargando ? 'Actualizando…' : 'Actualizar lista'}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltro(f.id)}
            aria-pressed={filtro === f.id}
            className={`rounded-full px-3 py-1 text-sm font-medium ${filtro === f.id ? 'bg-accent text-accent-ink' : 'bg-raised text-ink-body'}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {aviso && (
        <p role="status" className={aviso.ok ? 'text-emerald-500' : 'text-red-500'}>
          {aviso.texto}
        </p>
      )}
      {cargando && lista.length === 0 && <p className="text-ink-mute">Cargando cuentas…</p>}
      {error && <p className="text-red-500">No se pudo cargar la lista: {error}</p>}
      {!(cargando && lista.length === 0) && (!error || lista.length > 0) && (
        <>
          <p className="text-xs text-ink-mute">{visibles.length} de {lista.length} cuentas</p>
          {visibles.length === 0 ? (
            <p className="text-ink-mute">No hay cuentas para mostrar.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {visibles.map((p) => (
                <Fila key={p.id} p={p} nowMs={ahora} ocupado={ocupadoId === p.id} horaActual={() => Date.now() + offsetRef.current} onAccion={(a) => void ejecutar(p, a)} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
